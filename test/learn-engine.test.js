import assert from "node:assert/strict";
import test from "node:test";

import { askLearningQuestion } from "../src/learn/engine.js";

test("direct learning Q&A uses evidence quality in the model prompt", async () => {
  const seen = [];
  const result = await askLearningQuestion({
    bookPackage: {
      book: { identifier: "book-1", title: "Book One" },
      chunks: [
        {
          id: "chunk:book-1:ch01:tools:0000:abc",
          book_id: "book-1",
          chapter_index: 0,
          chapter_id: "ch01",
          chapter_title: "Tools",
          section_path: "Tools > Binding",
          chunk_index: 0,
          text: "agent tool use validates tool output"
        }
      ]
    },
    question: "agent tool output",
    chatClient: {
      async complete(messages) {
        seen.push(messages);
        return "answer";
      }
    }
  });

  assert.equal(result.evidence_quality.quality, "strong");
  assert.equal(result.citations.length, 1);
  assert.match(seen[0][0].content, /证据质量为 strong/);
  assert.match(seen[0][1].content, /chunk:book-1:ch01:tools:0000:abc/);
  assert.deepEqual(result.model_input.citation_ids, ["C1"]);
});
