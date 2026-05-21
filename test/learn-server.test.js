import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import { createLearningServer } from "../src/learn/server.js";

test("serves book summary, chunk search, and mocked ask responses", async () => {
  const dir = await mkdtemp(join(tmpdir(), "learn-server-"));
  try {
    await mkdir(join(dir, "chapters"));
    await writeFile(
      join(dir, "manifest.json"),
      JSON.stringify({
        book: { identifier: "book-1", title: "Book One" },
        outputs: { chapters_dir: "chapters" },
        totals: { chapters: 1, assets: 0, chunks: 1 },
        chapters: [{ index: 0, id: "ch01", title: "Chapter 1", path: "chapters/000-ch01.md" }],
        assets: []
      }),
      "utf8"
    );
    await writeFile(
      join(dir, "chunks.jsonl"),
      JSON.stringify({ book_id: "book-1", chapter_index: 0, chapter_id: "ch01", chapter_title: "Chapter 1", chunk_index: 0, text: "agent tool context" }),
      "utf8"
    );
    await writeFile(join(dir, "chapters", "000-ch01.md"), "# Chapter 1\n\nagent tool context", "utf8");

    const server = await createLearningServer({
      bookDir: dir,
      chatClient: {
        async complete() {
          return "书内依据：agent tool context\n\n补充说明：无";
        }
      }
    });
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const { port } = server.address();

    try {
      const book = await fetchJson(`http://127.0.0.1:${port}/api/book`);
      assert.equal(book.book.identifier, "book-1");
      assert.equal(book.summary.chunkCount, 1);

      const chunks = await fetchJson(`http://127.0.0.1:${port}/api/chunks?query=tool`);
      assert.equal(chunks.results.length, 1);
      assert.equal(chunks.results[0].chapter_id, "ch01");

      const ask = await fetchJson(`http://127.0.0.1:${port}/api/ask`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ question: "tool?" })
      });
      assert.match(ask.answer, /书内依据/);
      assert.equal(ask.citations.length, 1);
      assert.equal(ask.supplemental_policy, "book-first");
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

async function fetchJson(url, options) {
  const response = await fetch(url, options);
  assert.equal(response.status, 200);
  return response.json();
}
