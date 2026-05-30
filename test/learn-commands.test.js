import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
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

test("search command returns JSON-ready citations and evidence", async () => {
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

test("context command writes local Codex session files without agent commands", async () => {
  const dir = await makeBookPackage();
  const studiesDir = await mkdtemp(join(tmpdir(), "learn-context-studies-"));
  try {
    const result = await runLearnCommand(
      parseLearnArgs([
        "context",
        "--book",
        dir,
        "--studies-dir",
        studiesDir,
        "--query",
        "agent tool use",
        "--goal",
        "Understand tool use"
      ])
    );

    assert.equal(result.command, "context");
    assert.equal(result.session.evidence_quality.quality, "strong");
    assert.equal(result.agent_command, undefined);
    assert.match(await readFile(result.session.paths.context_markdown, "utf8"), /\[C1\]/);
    assert.match(await readFile(result.workspace.agentsPath, "utf8"), /Codex is the learner/);
  } finally {
    await rm(dir, { recursive: true, force: true });
    await rm(studiesDir, { recursive: true, force: true });
  }
});

test("legacy handoff now creates local context and does not run Claude Code", async () => {
  const dir = await makeBookPackage();
  const studiesDir = await mkdtemp(join(tmpdir(), "learn-legacy-studies-"));
  try {
    const result = await runLearnCommand(
      parseLearnArgs([
        "handoff",
        "--book",
        dir,
        "--studies-dir",
        studiesDir,
        "--question",
        "How do agent tools work?",
        "--goal",
        "Understand tool use"
      ])
    );

    assert.equal(result.legacy, true);
    assert.match(result.warnings[0], /does not run Claude Code/);
    assert.equal(result.agent_command, undefined);
    assert.equal(result.agent_output, undefined);
  } finally {
    await rm(dir, { recursive: true, force: true });
    await rm(studiesDir, { recursive: true, force: true });
  }
});

test("lab, note, and sessions commands persist local workspace records", async () => {
  const dir = await makeBookPackage();
  const studiesDir = await mkdtemp(join(tmpdir(), "learn-records-studies-"));
  try {
    const session = await runLearnCommand(
      parseLearnArgs(["session", "--book", dir, "--studies-dir", studiesDir, "--title", "Tool study"])
    );
    const lab = await runLearnCommand(
      parseLearnArgs(["lab", "--book", dir, "--studies-dir", studiesDir, "--title", "Tool lab", "--session-id", session.session.id])
    );
    const note = await runLearnCommand(
      parseLearnArgs([
        "note",
        "--book",
        dir,
        "--studies-dir",
        studiesDir,
        "--title",
        "Tool note",
        "--body",
        "Codex-authored note citing chunk:0.",
        "--chunk-id",
        "chunk:0"
      ])
    );
    const list = await runLearnCommand(parseLearnArgs(["sessions", "--book", dir, "--studies-dir", studiesDir]));

    assert.match(lab.lab.paths.dir, /labs/);
    assert.match(note.note.paths.markdown, /notes/);
    assert.equal(list.sessions.length, 1);
    assert.equal(list.notes.length, 1);
    assert.equal(list.labs.length, 1);
  } finally {
    await rm(dir, { recursive: true, force: true });
    await rm(studiesDir, { recursive: true, force: true });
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
  await writeFile(join(dir, "chapters", "000-tools.md"), "# Tool Use\n\nagent tool use", "utf8");
  return dir;
}
