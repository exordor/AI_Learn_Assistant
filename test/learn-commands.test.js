import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import { formatLearnResult, parseLearnArgs, runLearnCommand } from "../src/learn/commands.js";

test("parses legacy learn arguments as serve command", () => {
  const parsed = parseLearnArgs(["--book", "exports/book", "--port", "5199", "--export-dir", "~/Books"]);

  assert.equal(parsed.command, "serve");
  assert.equal(parsed.options.book, "exports/book");
  assert.equal(parsed.options.port, 5199);
  assert.equal(parsed.options.exportDir, "~/Books");
});

test("search command returns JSON-ready citations and markdown output", async () => {
  const dir = await makeBookPackage();
  try {
    const parsed = parseLearnArgs(["search", "--book", dir, "--query", "agent tool use", "--limit", "2", "--json"]);
    const result = await runLearnCommand(parsed);

    assert.equal(result.command, "search");
    assert.equal(result.query, "agent tool use");
    assert.equal(result.citations.length, 2);
    assert.equal(result.citations[0].chapter_title, "Tool Use");
    assert.equal(result.evidence_quality.quality, "strong");
    assert.match(formatLearnResult(result, { json: false }), /Tool Use/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("handoff dry-run builds Claude command and selected-chunk prompt only", async () => {
  const dir = await makeBookPackage();
  try {
    const parsed = parseLearnArgs([
      "handoff",
      "--book",
      dir,
      "--question",
      "How do agent tools work?",
      "--goal",
      "Understand tool use",
      "--query",
      "agent tool use",
      "--dry-run"
    ]);
    const result = await runLearnCommand(parsed);

    assert.equal(result.agent_output, null);
    assert.deepEqual(result.agent_command.slice(0, 5), ["claude", "-p", "--model", "glm-5v-turbo", "--output-format"]);
    assert.match(result.prompt, /\[C1\]/);
    assert.match(result.prompt, /Tool Use/);
    assert.doesNotMatch(result.prompt, /unrelated deployment text/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("practice dry-run includes the full practice contract", async () => {
  const dir = await makeBookPackage();
  try {
    const result = await runLearnCommand(
      parseLearnArgs(["practice", "--book", dir, "--topic", "tool use", "--dry-run"])
    );

    assert.match(result.prompt, /Learning objective/);
    assert.match(result.prompt, /Task prompt/);
    assert.match(result.prompt, /Constraints/);
    assert.match(result.prompt, /Expected output/);
    assert.match(result.prompt, /Acceptance checks/);
    assert.match(result.prompt, /Review rubric/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("review dry-run reads attempt file and includes review rubric", async () => {
  const dir = await makeBookPackage();
  try {
    const attemptPath = join(dir, "attempt.md");
    await writeFile(attemptPath, "I would bind the tool and validate its output.", "utf8");

    const result = await runLearnCommand(
      parseLearnArgs([
        "review",
        "--book",
        dir,
        "--question",
        "Review my tool-use answer",
        "--attempt-file",
        attemptPath,
        "--dry-run"
      ])
    );

    assert.match(result.prompt, /I would bind the tool/);
    assert.match(result.prompt, /Review rubric/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("handoff can run Claude through an injected runner", async () => {
  const dir = await makeBookPackage();
  try {
    const result = await runLearnCommand(
      parseLearnArgs(["handoff", "--book", dir, "--question", "tool?", "--dry-run"]),
      {
        agentRunner: async () => "unused"
      }
    );
    assert.equal(result.agent_output, null);

    const runResult = await runLearnCommand(
      parseLearnArgs(["handoff", "--book", dir, "--question", "tool?"]),
      {
        agentRunner: async ({ prompt, command }) => `ran ${command[0]} with ${prompt.includes("[C1]")}`
      }
    );

    assert.equal(runResult.agent_output, "ran claude with true");
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

async function makeBookPackage() {
  const dir = await mkdtemp(join(tmpdir(), "learn-commands-"));
  await mkdir(join(dir, "chapters"));
  await writeFile(
    join(dir, "manifest.json"),
    JSON.stringify({
      book: { identifier: "book-1", title: "Book One" },
      totals: { chapters: 1, assets: 0, chunks: 3 },
      chapters: [{ index: 0, id: "tools", title: "Tool Use", path: "chapters/000-tools.md" }],
      assets: []
    }),
    "utf8"
  );
  await writeFile(
    join(dir, "chunks.jsonl"),
    [
      JSON.stringify({ book_id: "book-1", chapter_index: 0, chapter_id: "tools", chapter_title: "Tool Use", chunk_index: 0, text: "agent tool use binds tools and validates output" }),
      JSON.stringify({ book_id: "book-1", chapter_index: 0, chapter_id: "tools", chapter_title: "Tool Use", chunk_index: 1, text: "agent tools need clear schemas and tool result handling" }),
      JSON.stringify({ book_id: "book-1", chapter_index: 0, chapter_id: "tools", chapter_title: "Tool Use", chunk_index: 2, text: "unrelated deployment text" })
    ].join("\n"),
    "utf8"
  );
  return dir;
}
