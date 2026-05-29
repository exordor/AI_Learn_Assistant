import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import { loadBookPackage } from "../src/learn/book-package.js";

test("loads a valid exported book package", async () => {
  const dir = await mkdtemp(join(tmpdir(), "learn-book-"));
  try {
    await mkdir(join(dir, "chapters"));
    await writeFile(
      join(dir, "manifest.json"),
      JSON.stringify({
        book: { identifier: "book-1", title: "Book One" },
        totals: { chapters: 1, assets: 0, chunks: 2 },
        chapters: [{ index: 0, id: "ch01", title: "Chapter 1", path: "chapters/000-ch01.md" }],
        assets: []
      }),
      "utf8"
    );
    await writeFile(
      join(dir, "chunks.jsonl"),
      [
        JSON.stringify({ book_id: "book-1", chapter_index: 0, chapter_id: "ch01", chapter_title: "Chapter 1", chunk_index: 0, text: "agent tool use" }),
        JSON.stringify({ book_id: "book-1", chapter_index: 0, chapter_id: "ch01", chapter_title: "Chapter 1", chunk_index: 1, text: "memory retrieval" })
      ].join("\n"),
      "utf8"
    );

    const pkg = await loadBookPackage(dir);

    assert.equal(pkg.bookDir, dir);
    assert.equal(pkg.book.identifier, "book-1");
    assert.equal(pkg.chunks.length, 2);
    assert.equal(pkg.summary.chunkCount, 2);
    assert.equal(pkg.summary.chapterCount, 1);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("prefers v2 content chunks and preserves section metadata", async () => {
  const dir = await mkdtemp(join(tmpdir(), "learn-book-v2-"));
  try {
    await mkdir(join(dir, "content", "chapters"), { recursive: true });
    await writeFile(
      join(dir, "manifest.json"),
      JSON.stringify({
        schema_version: 2,
        book: { identifier: "book-1", title: "Book One" },
        totals: { chapters: 1, assets: 0, chunks: 1 },
        chapters: [{ index: 0, id: "ch01", title: "Chapter 1", path: "chapters/000-ch01.md", content_path: "content/chapters/000-ch01.md" }],
        assets: []
      }),
      "utf8"
    );
    await writeFile(
      join(dir, "content", "chunks.jsonl"),
      JSON.stringify({
        id: "chunk:book-1:ch01:intro:0000:abc",
        book_id: "book-1",
        chapter_index: 0,
        chapter_id: "ch01",
        chapter_title: "Chapter 1",
        chapter_path: "content/chapters/000-ch01.md",
        section_id: "intro",
        section_title: "Intro",
        section_path: "Chapter 1 > Intro",
        chunk_index: 0,
        text: "agent tool use"
      }),
      "utf8"
    );
    await writeFile(
      join(dir, "chunks.jsonl"),
      JSON.stringify({ book_id: "book-1", chapter_id: "legacy", chunk_index: 0, text: "legacy" }),
      "utf8"
    );

    const pkg = await loadBookPackage(dir);

    assert.match(pkg.chunksPath, /content\/chunks\.jsonl$/);
    assert.equal(pkg.chunks[0].id, "chunk:book-1:ch01:intro:0000:abc");
    assert.equal(pkg.chunks[0].section_path, "Chapter 1 > Intro");
    assert.equal(pkg.chunks[0].chapter_path, "content/chapters/000-ch01.md");
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("rejects an invalid book package with a clear error", async () => {
  const dir = await mkdtemp(join(tmpdir(), "learn-book-invalid-"));
  try {
    await writeFile(join(dir, "manifest.json"), "{}", "utf8");
    await assert.rejects(
      () => loadBookPackage(dir),
      /chunks\.jsonl/
    );
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
