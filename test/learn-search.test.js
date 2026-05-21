import assert from "node:assert/strict";
import test from "node:test";

import { searchChunks, tokenize } from "../src/learn/search.js";

test("tokenizes mixed programming questions", () => {
  assert.deepEqual(tokenize("How do agent tools use memory?"), ["how", "agent", "tools", "use", "memory"]);
});

test("ranks chunks with keyword matches and returns metadata", () => {
  const chunks = [
    { chapter_index: 0, chapter_id: "intro", chapter_title: "Intro", chunk_index: 0, text: "agent memory storage only" },
    { chapter_index: 1, chapter_id: "tools", chapter_title: "Tool Use", chunk_index: 2, text: "agents call tools and validate tool output" },
    { chapter_index: 2, chapter_id: "ux", chapter_title: "UX", chunk_index: 0, text: "interface layout" }
  ];

  const results = searchChunks(chunks, "agent tool output", { limit: 2 });

  assert.equal(results.length, 2);
  assert.equal(results[0].chapter_id, "tools");
  assert.equal(results[0].chunk_index, 2);
  assert.ok(results[0].score > results[1].score);
  assert.ok(results[0].preview.length <= 320);
});

test("returns no chunks for an empty query", () => {
  assert.deepEqual(searchChunks([{ text: "anything" }], "   "), []);
});
