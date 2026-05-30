import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import { createLearningServer } from "../src/learn/server.js";

test("serves book summary, chunk search, and mocked ask responses", async () => {
  const dir = await mkdtemp(join(tmpdir(), "learn-server-"));
  try {
    const bookDir = join(dir, "book");
    const exportDir = join(dir, "external-exports");
    await writeBookPackage(bookDir, {
      identifier: "book-1",
      title: "Book One",
      chunkText: "agent tool context"
    });

    const server = await createLearningServer({
      bookDir,
      exportDir,
      legacyExportDir: join(dir, "legacy-exports"),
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
      assert.equal(book.storage.bookDir, bookDir);
      assert.equal(book.storage.exportDir, exportDir);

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
      assert.equal(ask.evidence_quality.quality, "partial");
      assert.equal(ask.supplemental_policy, "book-first");
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("disables legacy ask endpoint by default and serves study workspace records", async () => {
  const dir = await mkdtemp(join(tmpdir(), "learn-server-context-"));
  try {
    const bookDir = join(dir, "book");
    await writeBookPackage(bookDir, {
      identifier: "book-1",
      title: "Book One",
      chunkText: "agent tool context"
    });

    const server = await createLearningServer({
      bookDir,
      exportDir: join(dir, "external-exports"),
      legacyExportDir: join(dir, "legacy-exports"),
      studiesDir: join(dir, "studies")
    });
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const { port } = server.address();

    try {
      const ask = await fetchJsonResponse(`http://127.0.0.1:${port}/api/ask`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ question: "tool?" })
      });
      assert.equal(ask.status, 410);
      assert.match(ask.body.error, /Legacy \/api\/ask is disabled/);

      const session = await fetchJson(`http://127.0.0.1:${port}/api/sessions`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ title: "Tool study", query: "tool", limit: 1 })
      });
      assert.match(session.session.paths.context_markdown, /sessions/);

      const lab = await fetchJson(`http://127.0.0.1:${port}/api/labs`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ title: "Tool lab", session_id: session.session.id })
      });
      assert.match(lab.lab.paths.dir, /labs/);

      const note = await fetchJson(`http://127.0.0.1:${port}/api/notes`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ title: "Tool note", body: "Codex-authored note.", session_id: session.session.id })
      });
      assert.match(note.note.paths.markdown, /notes/);

      const list = await fetchJson(`http://127.0.0.1:${port}/api/sessions`);
      assert.equal(list.sessions.length, 1);
      assert.equal(list.notes.length, 1);
      assert.equal(list.labs.length, 1);
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("serves website library search and recommendation endpoints", async () => {
  const dir = await mkdtemp(join(tmpdir(), "learn-server-library-"));
  try {
    const bookDir = join(dir, "book");
    await writeBookPackage(bookDir, {
      identifier: "book-1",
      title: "Book One",
      chunkText: "agent tool context"
    });

    const server = await createLearningServer({
      bookDir,
      exportDir: join(dir, "external-exports"),
      legacyExportDir: join(dir, "legacy-exports"),
      env: {},
      fetchImpl: async (url) => {
        const value = String(url);
        if (value.includes("/api/v2/search")) {
          return jsonResponse({
            results: [
              {
                archive_id: "9781098166298",
                ourn: "urn:orm:book:9781098166298",
                title: "AI Engineering",
                description: "<p>Build AI applications.</p>",
                web_url: "/library/view/ai-engineering/9781098166298/"
              }
            ]
          });
        }
        throw new Error(`Unexpected URL ${url}`);
      }
    });
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const { port } = server.address();

    try {
      const search = await fetchJson(`http://127.0.0.1:${port}/api/library/search?query=ai%20agents&limit=1`);
      assert.equal(search.results[0].title, "AI Engineering");
      assert.match(search.results[0].export_command, /export:book/);

      const recommend = await fetchJson(`http://127.0.0.1:${port}/api/library/recommend`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ query: "ai agents", limit: 1 })
      });
      assert.equal(recommend.recommended_order[0].title, "AI Engineering");
      assert.match(recommend.warnings[0], /AI_API_KEY/);
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("uses migrated default sample package when bookDir is omitted", async () => {
  const dir = await mkdtemp(join(tmpdir(), "learn-server-default-export-"));
  try {
    const exportDir = join(dir, "external-exports");
    const defaultBookDir = join(exportDir, "9781098176495-building-applications-with-ai-agents");
    await writeBookPackage(defaultBookDir, {
      identifier: "default-book",
      title: "Default Book",
      chunkText: "default context"
    });

    const server = await createLearningServer({
      exportDir,
      legacyExportDir: join(dir, "legacy-exports")
    });
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const { port } = server.address();

    try {
      const book = await fetchJson(`http://127.0.0.1:${port}/api/book`);
      assert.equal(book.book.identifier, "default-book");
      assert.equal(book.storage.bookDir, defaultBookDir);
      assert.equal(book.storage.exportDir, exportDir);
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("exports a website book and switches the active package", async () => {
  const dir = await mkdtemp(join(tmpdir(), "learn-server-export-"));
  try {
    const initialDir = join(dir, "initial");
    const exportedDir = join(dir, "exported");
    await writeBookPackage(initialDir, {
      identifier: "book-1",
      title: "Book One",
      chunkText: "old agent context"
    });
    await writeBookPackage(exportedDir, {
      identifier: "book-2",
      title: "Book Two",
      chunkText: "new exported context"
    });

    const calls = [];
    const exportDir = join(dir, "external-exports");
    const server = await createLearningServer({
      bookDir: initialDir,
      exportDir,
      legacyExportDir: join(dir, "legacy-exports"),
      exportBookImpl: async (options) => {
        calls.push(options);
        return {
          exportDir: exportedDir,
          manifestPath: join(exportedDir, "manifest.json"),
          chapterCount: 1,
          chunkCount: 1
        };
      }
    });
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const { port } = server.address();

    try {
      const exported = await fetchJson(`http://127.0.0.1:${port}/api/library/export`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ url: "http://127.0.0.1:8081/library/view/book-two/2/" })
      });
      assert.equal(exported.exportDir, exportedDir);
      assert.equal(exported.loadedBook.title, "Book Two");
      assert.equal(exported.summary.chunkCount, 1);
      assert.equal(calls[0].bookUrl, "http://127.0.0.1:8081/library/view/book-two/2/");
      assert.equal(calls[0].outDir, exportDir);
      assert.equal(calls[0].resume, true);
      assert.equal(calls[0].chunkMaxChars, 3500);

      const active = await fetchJson(`http://127.0.0.1:${port}/api/book`);
      assert.equal(active.book.identifier, "book-2");

      const chunks = await fetchJson(`http://127.0.0.1:${port}/api/chunks?query=exported`);
      assert.equal(chunks.results.length, 1);
      assert.equal(chunks.results[0].book_id, "book-2");
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("rejects one-click export without a URL", async () => {
  const dir = await mkdtemp(join(tmpdir(), "learn-server-export-invalid-"));
  try {
    await writeBookPackage(dir, {
      identifier: "book-1",
      title: "Book One",
      chunkText: "agent context"
    });

    const server = await createLearningServer({
      bookDir: dir,
      exportDir: join(dir, "external-exports"),
      legacyExportDir: join(dir, "legacy-exports")
    });
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const { port } = server.address();

    try {
      const response = await fetchJsonResponse(`http://127.0.0.1:${port}/api/library/export`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({})
      });
      assert.equal(response.status, 400);
      assert.match(response.body.error, /url is required/i);
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("rejects concurrent one-click export requests", async () => {
  const dir = await mkdtemp(join(tmpdir(), "learn-server-export-concurrent-"));
  try {
    await writeBookPackage(dir, {
      identifier: "book-1",
      title: "Book One",
      chunkText: "agent context"
    });

    let finishExport;
    const exportStarted = new Promise((resolve) => {
      finishExport = resolve;
    });
    const server = await createLearningServer({
      bookDir: dir,
      exportDir: join(dir, "external-exports"),
      legacyExportDir: join(dir, "legacy-exports"),
      exportBookImpl: async () => {
        await exportStarted;
        return {
          exportDir: dir,
          manifestPath: join(dir, "manifest.json"),
          chapterCount: 1,
          chunkCount: 1
        };
      }
    });
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const { port } = server.address();

    try {
      const first = fetchJsonResponse(`http://127.0.0.1:${port}/api/library/export`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ url: "http://127.0.0.1:8081/library/view/book-one/1/" })
      });
      const second = await fetchJsonResponse(`http://127.0.0.1:${port}/api/library/export`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ url: "http://127.0.0.1:8081/library/view/book-two/2/" })
      });
      assert.equal(second.status, 409);
      assert.match(second.body.error, /export is already running/i);

      finishExport();
      assert.equal((await first).status, 200);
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

async function fetchJsonResponse(url, options) {
  const response = await fetch(url, options);
  const text = await response.text();
  return {
    status: response.status,
    body: text ? JSON.parse(text) : {}
  };
}

async function writeBookPackage(dir, { identifier, title, chunkText }) {
  await mkdir(join(dir, "chapters"), { recursive: true });
  await writeFile(
    join(dir, "manifest.json"),
    JSON.stringify({
      book: { identifier, title },
      outputs: { chapters_dir: "chapters" },
      totals: { chapters: 1, assets: 0, chunks: 1 },
      chapters: [{ index: 0, id: "ch01", title: "Chapter 1", path: "chapters/000-ch01.md" }],
      assets: []
    }),
    "utf8"
  );
  await writeFile(
    join(dir, "chunks.jsonl"),
    JSON.stringify({ book_id: identifier, chapter_index: 0, chapter_id: "ch01", chapter_title: "Chapter 1", chunk_index: 0, text: chunkText }),
    "utf8"
  );
  await writeFile(join(dir, "chapters", "000-ch01.md"), `# Chapter 1\n\n${chunkText}`, "utf8");
}

function jsonResponse(value) {
  return {
    ok: true,
    status: 200,
    statusText: "OK",
    async json() {
      return value;
    }
  };
}
