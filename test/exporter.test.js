import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import { exportBook } from "../src/exporter.js";

test("writes markdown, manifest, and chunks from an API client", async () => {
  const outRoot = await mkdtemp(join(tmpdir(), "book-export-"));
  const client = {
    async getBookMetadata() {
      return {
        identifier: "9781098176495",
        isbn: "9781098176495",
        ourn: "urn:orm:book:9781098176495",
        title: "Synthetic Book",
        table_of_contents: "http://local/toc",
        chapters: "http://local/chapters"
      };
    },
    async getTableOfContents() {
      return [{ title: "Chapter 1", url: "/library/view/book/9781098176495/ch01.html", children: [] }];
    },
    async getChapters() {
      return [
        {
          reference_id: "ch01",
          title: "Chapter 1",
          url: "/library/view/book/9781098176495/ch01.html",
          content_url: "http://local/files/ch01.html",
          indexed_position: 1
        }
      ];
    },
    async getText(url) {
      assert.equal(url, "http://local/files/ch01.html");
      return "<h1>Chapter 1</h1><p>Generated content.</p>";
    }
  };

  try {
    const result = await exportBook({
      bookUrl: "http://127.0.0.1:8081/library/view/building-applications-with/9781098176495/",
      outDir: outRoot,
      client,
      now: () => "2026-05-21T00:00:00.000Z",
      chunkMaxChars: 1000
    });

    assert.equal(result.chapterCount, 1);
    assert.equal(result.chunkCount, 1);

    const manifest = JSON.parse(await readFile(join(result.exportDir, "manifest.json"), "utf8"));
    assert.equal(manifest.schema_version, 2);
    assert.equal(manifest.book.identifier, "9781098176495");
    assert.equal(manifest.chapters[0].path, "chapters/000-ch01.md");
    assert.equal(manifest.chapters[0].content_path, "content/chapters/000-ch01.md");
    assert.equal(manifest.chapters[0].status, "exported");
    assert.equal(manifest.outputs.chunks_jsonl, "content/chunks.jsonl");
    assert.equal(manifest.outputs.compatibility_chunks_jsonl, "chunks.jsonl");

    const bookMarkdown = await readFile(join(result.exportDir, "book.md"), "utf8");
    assert.match(bookMarkdown, /# Chapter 1/);

    const chunks = (await readFile(join(result.exportDir, "chunks.jsonl"), "utf8")).trim().split("\n").map(JSON.parse);
    const contentChunks = (await readFile(join(result.exportDir, "content", "chunks.jsonl"), "utf8")).trim().split("\n").map(JSON.parse);
    assert.equal(chunks.length, 1);
    assert.deepEqual(contentChunks, chunks);
    assert.equal(chunks[0].schema_version, 2);
    assert.equal(chunks[0].kind, "source_chunk");
    assert.equal(chunks[0].chapter_path, "content/chapters/000-ch01.md");
    assert.equal(chunks[0].book_id, "9781098176495");
    assert.equal(chunks[0].chapter_id, "ch01");
    assert.match(chunks[0].id, /^chunk:9781098176495:ch01:/);
    assert.match(chunks[0].retrieval_text, /^Book: Synthetic Book\nChapter: Chapter 1\nSection:/);
    assert.deepEqual(chunks[0].structural_tags, ["heading", "paragraph"]);

    await stat(join(result.exportDir, "README.md"));
    await stat(join(result.exportDir, "AGENTS.md"));
    await stat(join(result.exportDir, "llms.txt"));
    await stat(join(result.exportDir, "retrieval", "search-config.json"));
    await stat(join(result.exportDir, "eval", "retrieval-questions.jsonl"));
    const retrievalItems = (await readFile(join(result.exportDir, "retrieval", "manifest.jsonl"), "utf8")).trim().split("\n").map(JSON.parse);
    assert.equal(retrievalItems[0].kind, "source_chunk");
    assert.equal(retrievalItems.at(-1).kind, "eval_file");
  } finally {
    await rm(outRoot, { recursive: true, force: true });
  }
});

test("downloads image assets and rewrites markdown image references", async () => {
  const outRoot = await mkdtemp(join(tmpdir(), "book-export-assets-"));
  const imageBytes = Buffer.from("fake-png");
  const requestedAssets = [];
  const client = {
    async getBookMetadata() {
      return {
        identifier: "9781098176495",
        isbn: "9781098176495",
        ourn: "urn:orm:book:9781098176495",
        title: "Synthetic Book",
        table_of_contents: "http://local/toc",
        chapters: "http://local/chapters"
      };
    },
    async getTableOfContents() {
      return [];
    },
    async getChapters() {
      return [
        {
          reference_id: "ch01",
          title: "Chapter 1",
          url: "/library/view/book/9781098176495/ch01.html",
          content_url: "http://local/files/ch01.html",
          indexed_position: 1
        }
      ];
    },
    async getText() {
      return '<h1>Chapter 1</h1><p><img src="assets/diagram.png" alt="Diagram"></p>';
    },
    async getBytes(url) {
      requestedAssets.push(url);
      assert.equal(url, "http://local/files/assets/diagram.png");
      return {
        bytes: imageBytes,
        contentType: "image/png"
      };
    }
  };

  try {
    const result = await exportBook({
      bookUrl: "http://127.0.0.1:8081/library/view/building-applications-with/9781098176495/",
      outDir: outRoot,
      client,
      now: () => "2026-05-21T00:00:00.000Z",
      chunkMaxChars: 1000
    });

    assert.deepEqual(requestedAssets, ["http://local/files/assets/diagram.png"]);
    await stat(join(result.exportDir, "assets", "diagram.png"));
    assert.equal(await readFile(join(result.exportDir, "assets", "diagram.png"), "utf8"), "fake-png");

    const chapterMarkdown = await readFile(join(result.exportDir, "chapters", "000-ch01.md"), "utf8");
    assert.match(chapterMarkdown, /!\[Diagram\]\(\.\.\/assets\/diagram\.png\)/);

    const contentChapterMarkdown = await readFile(join(result.exportDir, "content", "chapters", "000-ch01.md"), "utf8");
    assert.match(contentChapterMarkdown, /!\[Diagram\]\(\.\.\/\.\.\/assets\/diagram\.png\)/);

    const bookMarkdown = await readFile(join(result.exportDir, "book.md"), "utf8");
    assert.match(bookMarkdown, /!\[Diagram\]\(assets\/diagram\.png\)/);

    const manifest = JSON.parse(await readFile(join(result.exportDir, "manifest.json"), "utf8"));
    assert.equal(manifest.assets.length, 1);
    assert.equal(manifest.assets[0].path, "assets/diagram.png");
    assert.equal(manifest.assets[0].source_url, "http://local/files/assets/diagram.png");
    assert.match(manifest.assets[0].sha256, /^[a-f0-9]{64}$/);
  } finally {
    await rm(outRoot, { recursive: true, force: true });
  }
});

test("resume preserves existing asset manifest entries", async () => {
  const outRoot = await mkdtemp(join(tmpdir(), "book-export-resume-assets-"));
  const imageBytes = Buffer.from("fake-png");
  const client = {
    async getBookMetadata() {
      return {
        identifier: "9781098176495",
        isbn: "9781098176495",
        ourn: "urn:orm:book:9781098176495",
        title: "Synthetic Book",
        table_of_contents: "http://local/toc",
        chapters: "http://local/chapters"
      };
    },
    async getTableOfContents() {
      return [];
    },
    async getChapters() {
      return [
        {
          reference_id: "ch01",
          title: "Chapter 1",
          url: "/library/view/book/9781098176495/ch01.html",
          content_url: "http://local/files/ch01.html",
          indexed_position: 1
        }
      ];
    },
    async getText() {
      return '<h1>Chapter 1</h1><p><img src="assets/diagram.png" alt="Diagram"></p>';
    },
    async getBytes() {
      return {
        bytes: imageBytes,
        contentType: "image/png"
      };
    }
  };

  try {
    const first = await exportBook({
      bookUrl: "http://127.0.0.1:8081/library/view/building-applications-with/9781098176495/",
      outDir: outRoot,
      client,
      chunkMaxChars: 1000
    });

    const resumed = await exportBook({
      bookUrl: "http://127.0.0.1:8081/library/view/building-applications-with/9781098176495/",
      outDir: outRoot,
      client: {
        ...client,
        async getText() {
          throw new Error("resume should reuse existing chapter markdown");
        },
        async getBytes() {
          throw new Error("resume should reuse existing assets");
        }
      },
      chunkMaxChars: 1000,
      resume: true
    });

    assert.equal(resumed.exportDir, first.exportDir);
    const manifest = JSON.parse(await readFile(join(resumed.exportDir, "manifest.json"), "utf8"));
    assert.equal(manifest.assets.length, 1);
    assert.equal(manifest.assets[0].path, "assets/diagram.png");
    assert.equal(manifest.totals.assets, 1);
  } finally {
    await rm(outRoot, { recursive: true, force: true });
  }
});
