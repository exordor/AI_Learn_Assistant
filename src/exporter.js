import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";

import { BookApiClient } from "./api-client.js";
import { AssetRegistry, extractImageSources } from "./assets.js";
import { parseBookTarget } from "./book-url.js";
import { createChunks } from "./chunker.js";
import { sha256 } from "./hash.js";
import { htmlToMarkdown } from "./markdown.js";

export async function exportBook({
  bookUrl,
  outDir = "exports",
  client,
  now = () => new Date().toISOString(),
  chunkMaxChars = 3500,
  resume = false
}) {
  const target = parseBookTarget(bookUrl);
  const apiClient = client || new BookApiClient({ origin: target.origin });
  const bookMetadata = await apiClient.getBookMetadata(target);
  const toc = await apiClient.getTableOfContents(bookMetadata);
  const chapters = sortChapters(await apiClient.getChapters(bookMetadata));

  const exportId = slugify(`${target.bookId}-${bookMetadata.title || target.slug}`, target.bookId);
  const exportDir = join(outDir, exportId);
  const chapterDir = join(exportDir, "chapters");
  const previousManifest = resume ? await readExistingManifest(join(exportDir, "manifest.json")) : null;
  if (!resume) {
    await rm(exportDir, { recursive: true, force: true });
  }
  await mkdir(chapterDir, { recursive: true });

  const exportedAt = now();
  const assetRegistry = new AssetRegistry({
    exportDir,
    client: apiClient,
    assets: Array.isArray(previousManifest?.assets) ? previousManifest.assets : []
  });
  const chapterManifests = [];
  const allChunks = [];
  const bookParts = [`# ${bookMetadata.title || target.bookId}`.trim(), ""];

  for (const [index, chapter] of chapters.entries()) {
    const chapterId = getChapterId(chapter, index);
    const chapterPath = `chapters/${String(index).padStart(3, "0")}-${slugify(chapterId, `chapter-${index + 1}`)}.md`;
    const absoluteChapterPath = join(exportDir, chapterPath);
    const sourceUrl = resolveMaybe(chapter.url, target.origin);
    const contentUrl = resolveMaybe(chapter.content_url, target.origin);

    let markdown;
    let bookChapterMarkdown;
    let status = "exported";
    if (resume) {
      markdown = await readExistingFile(absoluteChapterPath);
      if (markdown) {
        status = "reused";
        bookChapterMarkdown = markdown.replaceAll("(../assets/", "(assets/");
      }
    }
    if (!markdown) {
      const html = await apiClient.getText(contentUrl);
      const imageSources = extractImageSources(html, contentUrl);
      for (const imageSource of imageSources) {
        await assetRegistry.ensure(imageSource);
      }

      markdown = buildChapterMarkdown(chapter, html, contentUrl, (imageSource) => {
        const asset = assetRegistry.get(imageSource);
        return asset ? `../${asset.path}` : imageSource;
      });
      bookChapterMarkdown = buildChapterMarkdown(chapter, html, contentUrl, (imageSource) => {
        const asset = assetRegistry.get(imageSource);
        return asset ? asset.path : imageSource;
      });
      await writeFile(absoluteChapterPath, `${markdown}\n`, "utf8");
    }

    const chunks = createChunks(markdown, {
      maxChars: chunkMaxChars,
      source: {
        bookId: bookMetadata.identifier || target.bookId,
        bookOurn: bookMetadata.ourn || target.bookOurn,
        chapterIndex: index,
        chapterId,
        chapterTitle: chapter.title || "",
        sourceUrl,
        contentUrl
      }
    });
    allChunks.push(...chunks);

    chapterManifests.push({
      index,
      id: chapterId,
      title: chapter.title || "",
      source_url: sourceUrl,
      content_url: contentUrl,
      path: chapterPath,
      status,
      indexed_position: chapter.indexed_position ?? null,
      is_skippable: chapter.is_skippable ?? null,
      char_count: markdown.length,
      sha256: sha256(markdown),
      chunk_count: chunks.length
    });

    bookParts.push(bookChapterMarkdown || markdown, "");
  }

  const bookMarkdown = `${bookParts.join("\n").trim()}\n`;
  await writeFile(join(exportDir, "book.md"), bookMarkdown, "utf8");
  await writeFile(join(exportDir, "chunks.jsonl"), `${allChunks.map((chunk) => JSON.stringify(chunk)).join("\n")}\n`, "utf8");

  const manifest = {
    schema_version: 1,
    exporter: {
      name: "ai-learn-assistant-exporter",
      version: "0.1.0",
      mode: "api-driven"
    },
    exported_at: exportedAt,
    source: {
      input_url: target.inputUrl,
      origin: target.origin,
      book_url: target.bookUrl,
      book_id: target.bookId,
      book_ourn: target.bookOurn
    },
    api: {
      metadata_url: target.metadataUrl,
      table_of_contents_url: bookMetadata.table_of_contents || "",
      chapters_url: bookMetadata.chapters || ""
    },
    book: {
      identifier: bookMetadata.identifier || target.bookId,
      isbn: bookMetadata.isbn || "",
      ourn: bookMetadata.ourn || target.bookOurn,
      title: bookMetadata.title || "",
      url: resolveMaybe(bookMetadata.url, target.origin),
      content_format: bookMetadata.content_format || "",
      page_count: bookMetadata.page_count ?? null,
      total_size: bookMetadata.total_size ?? null
    },
    outputs: {
      book_markdown: "book.md",
      chunks_jsonl: "chunks.jsonl",
      chapters_dir: "chapters",
      assets_dir: "assets"
    },
    assets: assetRegistry.list(),
    table_of_contents: toc,
    chapters: chapterManifests,
    totals: {
      chapters: chapterManifests.length,
      assets: assetRegistry.list().length,
      chunks: allChunks.length,
      chars: chapterManifests.reduce((sum, chapter) => sum + chapter.char_count, 0)
    }
  };

  await writeFile(join(exportDir, "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`, "utf8");

  return {
    exportDir,
    chapterCount: chapterManifests.length,
    chunkCount: allChunks.length,
    manifestPath: join(exportDir, "manifest.json")
  };
}

function sortChapters(chapters) {
  return [...chapters].sort((a, b) => {
    const left = a.indexed_position ?? Number.MAX_SAFE_INTEGER;
    const right = b.indexed_position ?? Number.MAX_SAFE_INTEGER;
    if (left !== right) return left - right;
    return String(a.url || a.reference_id || "").localeCompare(String(b.url || b.reference_id || ""));
  });
}

function buildChapterMarkdown(chapter, html, contentUrl, mapImageSrc = null) {
  const body = htmlToMarkdown(html, { baseUrl: contentUrl, mapImageSrc });
  const title = String(chapter.title || "").trim();
  if (!title) return body;
  if (body.startsWith("# ")) return body;
  return `# ${title}\n\n${body}`.trim();
}

function getChapterId(chapter, index) {
  const fromUrl = pathStem(chapter.content_url) || pathStem(chapter.url);
  return fromUrl || chapter.reference_id || `chapter-${index + 1}`;
}

function pathStem(value) {
  if (!value) return "";
  try {
    const parsed = new URL(value, "http://local");
    const name = basename(parsed.pathname);
    return name.replace(/\.[a-z0-9]+$/i, "");
  } catch {
    return "";
  }
}

function slugify(value, fallback) {
  const slug = String(value || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120);
  return slug || fallback;
}

function resolveMaybe(value, origin) {
  if (!value) return "";
  try {
    return new URL(value, origin).href;
  } catch {
    return String(value);
  }
}

async function readExistingFile(path) {
  try {
    return await readFile(path, "utf8");
  } catch {
    return "";
  }
}

async function readExistingManifest(path) {
  try {
    return JSON.parse(await readFile(path, "utf8"));
  } catch {
    return null;
  }
}
