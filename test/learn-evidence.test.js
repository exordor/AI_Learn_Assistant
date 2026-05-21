import assert from "node:assert/strict";
import test from "node:test";

import { assessEvidence } from "../src/learn/evidence.js";

test("marks evidence strong when selected chunks cover most query tokens", () => {
  const assessment = assessEvidence({
    query: "agent tool use",
    citations: [
      { score: 7, matches: { agent: 2, tool: 4 } },
      { score: 2, matches: { use: 1 } }
    ]
  });

  assert.equal(assessment.quality, "strong");
  assert.equal(assessment.coverage, 1);
});

test("marks evidence partial when chunks exist but coverage is weak", () => {
  const assessment = assessEvidence({
    query: "nextjs server actions cache",
    citations: [{ score: 2, matches: { cache: 1 } }]
  });

  assert.equal(assessment.quality, "partial");
  assert.ok(assessment.coverage > 0);
  assert.ok(assessment.coverage < 0.6);
});

test("marks evidence insufficient when no chunks match", () => {
  const assessment = assessEvidence({
    query: "anything",
    citations: []
  });

  assert.equal(assessment.quality, "insufficient");
  assert.equal(assessment.coverage, 0);
});
