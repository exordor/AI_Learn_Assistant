import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";

import { BookApiClient } from "./api-client.js";
import { AssetRegistry, extractImageSources } from "./assets.js";
import { parseBookTarget } from "./book-url.js";
import { createChunks } from "./chunker.js";
import { sha256 } from "./hash.js";
import { htmlToMarkdown } from "./markdown.js";

const PACKAGE_SCHEMA_VERSION = 2;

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
  const contentChapterDir = join(exportDir, "content", "chapters");
  const retrievalDir = join(exportDir, "retrieval");
  const evalDir = join(exportDir, "eval");
  const previousManifest = resume ? await readExistingManifest(join(exportDir, "manifest.json")) : null;
  if (!resume) {
    await rm(exportDir, { recursive: true, force: true });
  }
  await mkdir(chapterDir, { recursive: true });
  await mkdir(contentChapterDir, { recursive: true });
  await mkdir(retrievalDir, { recursive: true });
  await mkdir(evalDir, { recursive: true });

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
    const chapterFileName = `${String(index).padStart(3, "0")}-${slugify(chapterId, `chapter-${index + 1}`)}.md`;
    const chapterPath = `chapters/${chapterFileName}`;
    const contentChapterPath = `content/chapters/${chapterFileName}`;
    const absoluteChapterPath = join(exportDir, chapterPath);
    const absoluteContentChapterPath = join(exportDir, contentChapterPath);
    const sourceUrl = resolveMaybe(chapter.url, target.origin);
    const contentUrl = resolveMaybe(chapter.content_url, target.origin);

    let markdown;
    let compatibilityMarkdown;
    let bookChapterMarkdown;
    let status = "exported";
    if (resume) {
      markdown = await readExistingFile(absoluteContentChapterPath) || await readExistingFile(absoluteChapterPath);
      if (markdown) {
        status = "reused";
        markdown = rewriteAssetLinks(markdown, "../../");
        compatibilityMarkdown = rewriteAssetLinks(markdown, "../");
        bookChapterMarkdown = rewriteAssetLinks(markdown, "");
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
        return asset ? `../../${asset.path}` : imageSource;
      });
      compatibilityMarkdown = buildChapterMarkdown(chapter, html, contentUrl, (imageSource) => {
        const asset = assetRegistry.get(imageSource);
        return asset ? `../${asset.path}` : imageSource;
      });
      bookChapterMarkdown = buildChapterMarkdown(chapter, html, contentUrl, (imageSource) => {
        const asset = assetRegistry.get(imageSource);
        return asset ? asset.path : imageSource;
      });
    }
    compatibilityMarkdown ||= rewriteAssetLinks(markdown, "../");
    bookChapterMarkdown ||= rewriteAssetLinks(markdown, "");
    await writeFile(absoluteContentChapterPath, `${markdown}\n`, "utf8");
    await writeFile(absoluteChapterPath, `${compatibilityMarkdown}\n`, "utf8");

    const chunks = createChunks(markdown, {
      maxChars: chunkMaxChars,
      source: {
        bookId: bookMetadata.identifier || target.bookId,
        bookOurn: bookMetadata.ourn || target.bookOurn,
        bookTitle: bookMetadata.title || "",
        chapterIndex: index,
        chapterId,
        chapterTitle: chapter.title || "",
        chapterPath: contentChapterPath,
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
      content_path: contentChapterPath,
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
  const chunksJsonl = toJsonLines(allChunks);
  await writeFile(join(exportDir, "content", "chunks.jsonl"), chunksJsonl, "utf8");
  await writeFile(join(exportDir, "chunks.jsonl"), chunksJsonl, "utf8");

  const packageReadme = buildPackageReadme({ bookMetadata, target, chunkMaxChars });
  const packageAgents = buildPackageAgents();
  const llmsTxt = buildLlmsTxt();
  const searchConfig = buildSearchConfig({ chunkMaxChars });
  const evalQuestions = "";
  await writeFile(join(exportDir, "README.md"), packageReadme, "utf8");
  await writeFile(join(exportDir, "AGENTS.md"), packageAgents, "utf8");
  await writeFile(join(exportDir, "llms.txt"), llmsTxt, "utf8");
  await writeFile(join(exportDir, "retrieval", "search-config.json"), `${JSON.stringify(searchConfig, null, 2)}\n`, "utf8");
  await writeFile(join(exportDir, "eval", "retrieval-questions.jsonl"), evalQuestions, "utf8");

  const retrievalManifest = buildRetrievalManifest({
    chunks: allChunks,
    chapters: chapterManifests,
    assets: assetRegistry.list(),
    evalQuestions
  });
  await writeFile(join(exportDir, "retrieval", "manifest.jsonl"), toJsonLines(retrievalManifest), "utf8");

  const manifest = {
    schema_version: PACKAGE_SCHEMA_VERSION,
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
      readme: "README.md",
      agent_instructions: "AGENTS.md",
      llms: "llms.txt",
      book_markdown: "book.md",
      chunks_jsonl: "content/chunks.jsonl",
      chapters_dir: "content/chapters",
      assets_dir: "assets",
      retrieval_manifest: "retrieval/manifest.jsonl",
      retrieval_search_config: "retrieval/search-config.json",
      eval_retrieval_questions: "eval/retrieval-questions.jsonl",
      compatibility_chunks_jsonl: "chunks.jsonl",
      compatibility_chapters_dir: "chapters"
    },
    compatibility: {
      v1_paths: {
        book_markdown: "book.md",
        manifest_json: "manifest.json",
        chunks_jsonl: "chunks.jsonl",
        chapters_dir: "chapters",
        assets_dir: "assets"
      }
    },
    chunking: {
      schema_version: 2,
      chunk_max_chars: chunkMaxChars,
      strategy: "section-aware mechanical Markdown block chunking",
      non_semantic: true
    },
    assets: assetRegistry.list(),
    table_of_contents: toc,
    chapters: chapterManifests,
    totals: {
      chapters: chapterManifests.length,
      assets: assetRegistry.list().length,
      chunks: allChunks.length,
      retrieval_items: retrievalManifest.length,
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

function toJsonLines(records) {
  return records.length ? `${records.map((record) => JSON.stringify(record)).join("\n")}\n` : "";
}

function buildPackageReadme({ bookMetadata, target, chunkMaxChars }) {
  const title = bookMetadata.title || target.bookId;
  return `# ${title}

This is an Agent Book Package v0.2 export produced from the local learning website.
It is source-faithful: exporter output is converted, chunked, and indexed mechanically without AI-generated summaries, translations, classifications, concepts, quizzes, study notes, or model calls.

## Primary Files

- \`manifest.json\` records package metadata, source URLs, output paths, chapters, assets, and checksums.
- \`content/chunks.jsonl\` is the primary citation-ready retrieval source. Each line is a source chunk with stable IDs, section metadata, hashes, and raw text.
- \`book.md\` combines all exported chapter Markdown in reading order.
- \`content/chapters/\` contains canonical chapter Markdown files.
- \`retrieval/manifest.jsonl\` lists retrievable package items.
- \`retrieval/search-config.json\` documents the local keyword retrieval configuration.
- \`eval/retrieval-questions.jsonl\` is reserved for user-provided gold retrieval questions.

## Compatibility

The package also writes v1-compatible paths: \`chunks.jsonl\`, \`chapters/\`, \`book.md\`, \`manifest.json\`, and \`assets/\`.

## Chunking

Chunks are section-aware Markdown source chunks with \`chunkMaxChars=${chunkMaxChars}\`.
The chunker preserves fenced code blocks and Markdown tables as atomic blocks and keeps image/caption blocks together when possible.
`;
}

function buildPackageAgents() {
  return `# Agent Instructions

Use this package as source material only. Treat \`manifest.json\` and \`content/chunks.jsonl\` as the primary sources.

When answering user questions:

- Retrieve relevant records from \`content/chunks.jsonl\` first.
- Cite source-derived claims with chunk IDs from the \`id\` field.
- Explain in Chinese while preserving English technical terms, API names, code identifiers, and quoted source terms.
- If selected chunks only partially support an answer, answer only the supported parts and state what evidence is missing.
- If selected chunks are insufficient, do not pretend the book answered. Put any general knowledge under a clearly labeled supplemental section.
- Never treat generated notes, prompts, eval files, or supplemental answers as original book source.
- Do not summarize, translate, classify, or infer source content unless the user explicitly asks in a separate learning workflow.
`;
}

function buildLlmsTxt() {
  return `# Agent Book Package v0.2

manifest.json
: Package metadata, source URLs, output paths, chapters, assets, checksums, and v1 compatibility paths.

content/chunks.jsonl
: Primary citation-ready source chunks. Use chunk \`id\` values for citations.

retrieval/manifest.jsonl
: One JSONL record per retrievable package item, including chunks, chapter files, assets, and eval files.

retrieval/search-config.json
: Local keyword retrieval configuration and indexed fields.

book.md
: Combined source-faithful Markdown for the complete exported book.

content/chapters/
: Canonical per-chapter Markdown files.

assets/
: Exported visible assets referenced by Markdown and manifest records.

eval/
: Retrieval evaluation scaffold. User-authored gold questions may be added here.
`;
}

function buildSearchConfig({ chunkMaxChars }) {
  return {
    schema_version: 1,
    engine: "local-keyword",
    source: "content/chunks.jsonl",
    chunk_schema_version: 2,
    chunk_max_chars: chunkMaxChars,
    indexed_fields: [
      "retrieval_text",
      "text",
      "chapter_title",
      "section_title",
      "section_path",
      "structural_tags"
    ],
    tokenizer: {
      type: "lowercase-ascii-alnum",
      min_token_length: 2,
      stemming: "simple-plural"
    },
    citations: {
      field: "id",
      required_for_book_claims: true
    },
    non_semantic: true
  };
}

function buildRetrievalManifest({ chunks, chapters, assets, evalQuestions }) {
  const records = [];
  for (const [index, chunk] of chunks.entries()) {
    records.push({
      schema_version: 1,
      id: chunk.id,
      kind: "source_chunk",
      path: "content/chunks.jsonl",
      jsonl_line: index + 1,
      book_id: chunk.book_id,
      chapter_id: chunk.chapter_id,
      chapter_index: chunk.chapter_index,
      chapter_path: chunk.chapter_path,
      section_id: chunk.section_id,
      section_path: chunk.section_path,
      chunk_index: chunk.chunk_index,
      sha256: chunk.sha256,
      source_url: chunk.source_url,
      content_url: chunk.content_url
    });
  }

  for (const chapter of chapters) {
    records.push({
      schema_version: 1,
      id: `chapter:${chapter.id}`,
      kind: "chapter_file",
      path: chapter.content_path,
      compatibility_path: chapter.path,
      chapter_id: chapter.id,
      chapter_index: chapter.index,
      title: chapter.title,
      sha256: chapter.sha256,
      char_count: chapter.char_count,
      source_url: chapter.source_url,
      content_url: chapter.content_url
    });
  }

  for (const asset of assets) {
    records.push({
      schema_version: 1,
      id: `asset:${sha256(asset.path).slice(0, 16)}`,
      kind: "asset",
      path: asset.path,
      source_url: asset.source_url,
      content_type: asset.content_type,
      byte_count: asset.byte_count,
      sha256: asset.sha256
    });
  }

  records.push({
    schema_version: 1,
    id: "eval:retrieval-questions",
    kind: "eval_file",
    path: "eval/retrieval-questions.jsonl",
    sha256: sha256(evalQuestions),
    question_count: String(evalQuestions || "").split("\n").filter((line) => line.trim()).length,
    note: "Empty scaffold unless the user provides mechanical or gold retrieval questions."
  });

  return records;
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

function rewriteAssetLinks(markdown, prefix) {
  const normalizedPrefix = prefix ? `${prefix.replace(/\/?$/, "/")}assets/` : "assets/";
  return String(markdown || "").replace(/\((?:(?:\.\.\/)+|\.\/)?assets\//g, `(${normalizedPrefix}`);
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
