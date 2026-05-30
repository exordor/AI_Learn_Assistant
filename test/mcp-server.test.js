import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";

import { createLearningMcpServer } from "../src/mcp/server.js";

test("MCP server exposes retrieval/evidence/workspace tools without answer_question", async () => {
  const root = await mkdtemp(join(tmpdir(), "learn-mcp-"));
  const bookDir = join(root, "book");
  const studiesDir = join(root, "studies");
  await writeBookPackage(bookDir);

  const { server } = await createLearningMcpServer({
    bookDir,
    exportDir: join(root, "exports"),
    studiesDir,
    legacyExportDir: join(root, "legacy-exports")
  });
  const client = new Client({ name: "mcp-test-client", version: "1.0.0" }, { capabilities: {} });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();

  try {
    await server.connect(serverTransport);
    await client.connect(clientTransport);

    const tools = await client.listTools();
    const names = tools.tools.map((tool) => tool.name).sort();
    assert.deepEqual(names, [
      "assess_evidence",
      "book_info",
      "create_lab_workspace",
      "create_study_session",
      "get_chapter",
      "get_chunk",
      "list_sessions",
      "record_learning_note",
      "search_chunks"
    ]);
    assert.equal(names.includes("answer_question"), false);

    const search = toolJson(await client.callTool({ name: "search_chunks", arguments: { query: "agent tool", limit: 2 } }));
    assert.equal(search.citations.length, 2);
    assert.equal(search.evidence_quality.quality, "strong");

    const chunk = toolJson(await client.callTool({ name: "get_chunk", arguments: { chunk_id: search.citations[0].id } }));
    assert.match(chunk.chunk.text, /agent tool use/);

    const chapter = toolJson(await client.callTool({ name: "get_chapter", arguments: { chapter_id: "tools" } }));
    assert.match(chapter.text, /# Tool Use/);

    const evidence = toolJson(await client.callTool({
      name: "assess_evidence",
      arguments: { query: "agent tool", chunk_ids: [search.citations[0].id] }
    }));
    assert.equal(evidence.evidence_quality.quality, "strong");

    const session = toolJson(await client.callTool({
      name: "create_study_session",
      arguments: { title: "Tool study", query: "agent tool", limit: 1 }
    }));
    assert.match(session.session.paths.context_markdown, /sessions/);

    const lab = toolJson(await client.callTool({
      name: "create_lab_workspace",
      arguments: { title: "Tool lab", session_id: session.session.id }
    }));
    assert.match(lab.lab.paths.dir, /labs/);

    const note = toolJson(await client.callTool({
      name: "record_learning_note",
      arguments: { title: "Tool note", body: "Codex note.", session_id: session.session.id, chunk_ids: [search.citations[0].id] }
    }));
    assert.equal(note.note.chunk_ids[0], search.citations[0].id);

    const list = toolJson(await client.callTool({ name: "list_sessions", arguments: {} }));
    assert.equal(list.sessions.length, 1);
    assert.equal(list.notes.length, 1);
    assert.equal(list.labs.length, 1);
  } finally {
    await client.close().catch(() => {});
    await server.close().catch(() => {});
    await rm(root, { recursive: true, force: true });
  }
});

function toolJson(result) {
  return JSON.parse(result.content[0].text);
}

async function writeBookPackage(dir) {
  await mkdir(join(dir, "chapters"), { recursive: true });
  await writeFile(
    join(dir, "manifest.json"),
    JSON.stringify({
      book: { identifier: "book-1", title: "Book One" },
      outputs: { chapters_dir: "chapters" },
      totals: { chapters: 1, assets: 0, chunks: 2 },
      chapters: [{ index: 0, id: "tools", title: "Tool Use", path: "chapters/000-tools.md" }],
      assets: []
    }),
    "utf8"
  );
  await writeFile(
    join(dir, "chunks.jsonl"),
    [
      JSON.stringify({ id: "chunk-tools-0", book_id: "book-1", chapter_index: 0, chapter_id: "tools", chapter_title: "Tool Use", chunk_index: 0, text: "agent tool use validates output" }),
      JSON.stringify({ id: "chunk-tools-1", book_id: "book-1", chapter_index: 0, chapter_id: "tools", chapter_title: "Tool Use", chunk_index: 1, text: "tool schemas guide agent calls" })
    ].join("\n"),
    "utf8"
  );
  await writeFile(join(dir, "chapters", "000-tools.md"), "# Tool Use\n\nagent tool use validates output", "utf8");
}
