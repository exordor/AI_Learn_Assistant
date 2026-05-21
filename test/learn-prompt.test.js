import assert from "node:assert/strict";
import test from "node:test";

import { buildAskMessages } from "../src/learn/prompt.js";

test("builds a book-first prompt from selected chunks only", () => {
  const messages = buildAskMessages({
    book: { identifier: "book-1", title: "Book One" },
    question: "How do tools work?",
    chunks: [
      { citation_id: "C1", chapter_index: 3, chunk_index: 4, chapter_title: "Tools", text: "Tool context" }
    ]
  });

  assert.equal(messages.length, 2);
  assert.equal(messages[0].role, "system");
  assert.equal(messages[1].role, "user");
  assert.match(messages[0].content, /书内优先/);
  assert.match(messages[1].content, /\[C1\]/);
  assert.match(messages[1].content, /Tool context/);
  assert.doesNotMatch(messages[1].content, /whole book/);
});
