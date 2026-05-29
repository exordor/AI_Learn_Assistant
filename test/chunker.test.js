import assert from "node:assert/strict";
import test from "node:test";

import { createChunks } from "../src/chunker.js";

test("creates mechanical chunks with stable hashes", () => {
  const chunks = createChunks("alpha beta\n\ncharlie delta\n\necho foxtrot", {
    maxChars: 20,
    source: {
      bookId: "9781098176495",
      chapterId: "ch01",
      sourceUrl: "http://127.0.0.1:8081/ch01.html"
    }
  });

  assert.equal(chunks.length, 3);
  assert.deepEqual(
    chunks.map((chunk) => chunk.chunk_index),
    [0, 1, 2]
  );
  assert.equal(chunks[0].book_id, "9781098176495");
  assert.equal(chunks[0].chapter_id, "ch01");
  assert.equal(chunks[0].source_url, "http://127.0.0.1:8081/ch01.html");
  assert.match(chunks[0].sha256, /^[a-f0-9]{64}$/);
  assert.ok(chunks.every((chunk) => typeof chunk.text === "string" && chunk.text.length <= 20));
});

test("creates section-aware v2 chunks with retrieval metadata", () => {
  const markdown = [
    "# Chapter 1",
    "",
    "## Setup",
    "",
    "Intro paragraph for setup.",
    "",
    "```js",
    "const tool = createTool();",
    "tool.run();",
    "```",
    "",
    "| Option | Meaning |",
    "|---|---|",
    "| dry-run | preview |",
    "",
    "![Diagram](../../assets/diagram.png)",
    "",
    "_Figure 1. Tool flow_"
  ].join("\n");

  const chunks = createChunks(markdown, {
    maxChars: 70,
    source: {
      bookId: "book-1",
      bookTitle: "Book One",
      bookOurn: "urn:book:1",
      chapterIndex: 0,
      chapterId: "ch01",
      chapterTitle: "Chapter 1",
      chapterPath: "content/chapters/000-ch01.md",
      sourceUrl: "http://local/ch01",
      contentUrl: "http://local/ch01.html"
    }
  });

  assert.ok(chunks.length >= 4);
  assert.ok(chunks.every((chunk) => chunk.schema_version === 2));
  assert.ok(chunks.every((chunk) => chunk.id.startsWith("chunk:book-1:ch01:")));
  assert.ok(chunks.every((chunk) => chunk.section_path === "Chapter 1 > Setup" || chunk.section_path === "Chapter 1"));
  assert.match(chunks[0].retrieval_text, /^Book: Book One\nChapter: Chapter 1\nSection:/);

  const codeChunk = chunks.find((chunk) => chunk.has_code);
  assert.match(codeChunk.text, /```js\nconst tool = createTool\(\);\ntool\.run\(\);\n```/);

  const tableChunk = chunks.find((chunk) => chunk.structural_tags.includes("table"));
  assert.match(tableChunk.text, /\| dry-run \| preview \|/);

  const imageChunk = chunks.find((chunk) => chunk.has_image);
  assert.deepEqual(imageChunk.asset_refs, ["assets/diagram.png"]);
  assert.match(imageChunk.text, /Figure 1\. Tool flow/);
});
