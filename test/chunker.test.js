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
