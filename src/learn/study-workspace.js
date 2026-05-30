import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";

export async function ensureStudyWorkspace({ bookPackage, studiesDir = "studies" }) {
  const bookId = safeId(bookPackage.book.identifier || bookPackage.book.isbn || bookPackage.book.ourn || bookPackage.book.title || "book");
  const dir = resolve(studiesDir, bookId);
  const sessionsDir = join(dir, "sessions");
  const notesDir = join(dir, "notes");
  const labsDir = join(dir, "labs");
  const agentsPath = join(dir, "AGENTS.md");

  await mkdir(sessionsDir, { recursive: true });
  await mkdir(notesDir, { recursive: true });
  await mkdir(labsDir, { recursive: true });
  await writeFile(agentsPath, buildStudyAgentsMarkdown({ bookPackage, bookId }), { encoding: "utf8", flag: "wx" }).catch((error) => {
    if (error.code !== "EEXIST") throw error;
  });

  return {
    bookId,
    dir,
    sessionsDir,
    notesDir,
    labsDir,
    agentsPath
  };
}

export async function createStudySession({
  workspace,
  bookPackage,
  title = "",
  goal = "",
  query = "",
  evidence = null,
  citations = [],
  now = new Date()
}) {
  const createdAt = now.toISOString();
  const id = recordId("session", title || goal || query || "study", now);
  const dir = join(workspace.sessionsDir, id);
  await mkdir(dir, { recursive: true });

  const session = {
    id,
    type: "study_session",
    created_at: createdAt,
    updated_at: createdAt,
    title: String(title || "").trim() || "Study session",
    goal: String(goal || "").trim(),
    query: String(query || "").trim(),
    book: bookSummary(bookPackage),
    evidence_quality: evidence,
    citations: citations.map(sessionCitation),
    paths: {
      dir,
      session_json: join(dir, "session.json"),
      context_markdown: join(dir, "context.md")
    }
  };

  await writeFile(session.paths.session_json, `${JSON.stringify(session, null, 2)}\n`, "utf8");
  await writeFile(session.paths.context_markdown, buildSessionMarkdown(session), "utf8");
  return session;
}

export async function createLabWorkspace({
  workspace,
  bookPackage,
  title = "",
  sessionId = "",
  description = "",
  now = new Date()
}) {
  const createdAt = now.toISOString();
  const id = recordId("lab", title || "workspace", now);
  const dir = join(workspace.labsDir, id);
  await mkdir(dir, { recursive: true });

  const lab = {
    id,
    type: "lab_workspace",
    created_at: createdAt,
    updated_at: createdAt,
    title: String(title || "").trim() || "Lab workspace",
    description: String(description || "").trim(),
    session_id: String(sessionId || "").trim(),
    book: bookSummary(bookPackage),
    paths: {
      dir,
      lab_json: join(dir, "lab.json"),
      readme: join(dir, "README.md")
    }
  };

  await writeFile(lab.paths.lab_json, `${JSON.stringify(lab, null, 2)}\n`, "utf8");
  await writeFile(lab.paths.readme, buildLabReadme(lab), "utf8");
  return lab;
}

export async function recordLearningNote({
  workspace,
  bookPackage,
  title = "",
  body = "",
  sessionId = "",
  chunkIds = [],
  now = new Date()
}) {
  const noteBody = String(body || "").trim();
  if (!noteBody) throw new Error("body is required");

  const createdAt = now.toISOString();
  const id = recordId("note", title || "note", now);
  const note = {
    id,
    type: "learning_note",
    created_at: createdAt,
    updated_at: createdAt,
    title: String(title || "").trim() || "Learning note",
    body: noteBody,
    session_id: String(sessionId || "").trim(),
    chunk_ids: Array.isArray(chunkIds) ? chunkIds.map(String) : [],
    book: bookSummary(bookPackage),
    paths: {
      note_json: join(workspace.notesDir, `${id}.json`),
      markdown: join(workspace.notesDir, `${id}.md`)
    }
  };

  await writeFile(note.paths.note_json, `${JSON.stringify(note, null, 2)}\n`, "utf8");
  await writeFile(note.paths.markdown, buildNoteMarkdown(note), "utf8");
  return note;
}

export async function listStudySessions({ workspace }) {
  return {
    sessions: await readRecords(workspace.sessionsDir, "session.json"),
    notes: await readRecords(workspace.notesDir, ".json"),
    labs: await readRecords(workspace.labsDir, "lab.json")
  };
}

export function buildStudyAgentsMarkdown({ bookPackage, bookId = "<book-id>" } = {}) {
  const title = bookPackage?.book?.title || bookPackage?.book?.identifier || "<book-title>";
  const bookDir = bookPackage?.bookDir || "<exported-book-dir>";

  return `# Codex Study Workspace

This workspace is for book package \`${title}\` (\`${bookId}\`).

Codex is the learner and reasoning agent. AI_Learn_Assistant is only the local
retrieval, evidence, and storage tool layer.

## Required Flow

- Before making book-derived claims, call the AI_Learn_Assistant MCP tools to
  retrieve evidence: \`book_info\`, \`search_chunks\`, \`get_chunk\`,
  \`get_chapter\`, and \`assess_evidence\`.
- Cite source chunk IDs for book-derived claims. If evidence is partial or
  insufficient, state the limitation before adding supplemental knowledge.
- Write experiments, code, and scratch work under \`labs/\`.
- Store study notes through \`record_learning_note\` or under \`notes/\`.
- Keep exported package files read-only. The source package is:
  \`${bookDir}\`

## Boundaries

- Do not export additional website content from this workspace.
- Do not read or inspect website source code.
- Do not ask AI_Learn_Assistant to summarize, translate, classify, tag, or infer
  concepts from the book. Codex may reason over retrieved chunks after evidence
  has been selected.
- Do not transmit private book content to external services unless the user
  explicitly initiates that action.
`;
}

function buildSessionMarkdown(session) {
  const lines = [
    `# ${session.title}`,
    "",
    `Book: ${session.book.title || session.book.identifier}`,
    `Session: ${session.id}`,
    `Created: ${session.created_at}`,
    ""
  ];

  if (session.goal) lines.push(`Goal: ${session.goal}`, "");
  if (session.query) lines.push(`Query: ${session.query}`, "");
  if (session.evidence_quality) {
    lines.push(
      "## Evidence",
      "",
      `Quality: ${session.evidence_quality.quality}`,
      `Coverage: ${Math.round((session.evidence_quality.coverage || 0) * 100)}%`,
      ""
    );
  }

  if (session.citations.length) {
    lines.push("## Selected Chunks", "");
    for (const citation of session.citations) {
      lines.push(
        `### [${citation.citation_id}] ${citation.id}`,
        "",
        `Chapter: ${citation.chapter_title || citation.chapter_id}`,
        `Location: chapter_index=${citation.chapter_index}; chunk_index=${citation.chunk_index}`,
        "",
        citation.text,
        ""
      );
    }
  }

  return `${lines.join("\n")}\n`;
}

function buildLabReadme(lab) {
  const lines = [
    `# ${lab.title}`,
    "",
    `Lab: ${lab.id}`,
    `Book: ${lab.book.title || lab.book.identifier}`,
    ""
  ];
  if (lab.session_id) lines.push(`Session: ${lab.session_id}`, "");
  if (lab.description) lines.push("## Description", "", lab.description, "");
  lines.push(
    "## Workspace Rules",
    "",
    "- Keep lab files inside this directory.",
    "- Cite chunk IDs in notes or explanations that make book-derived claims.",
    "- Treat the exported book package as read-only.",
    ""
  );
  return `${lines.join("\n")}\n`;
}

function buildNoteMarkdown(note) {
  const lines = [
    `# ${note.title}`,
    "",
    `Note: ${note.id}`,
    `Book: ${note.book.title || note.book.identifier}`,
    `Created: ${note.created_at}`,
    ""
  ];
  if (note.session_id) lines.push(`Session: ${note.session_id}`, "");
  if (note.chunk_ids.length) lines.push(`Chunks: ${note.chunk_ids.join(", ")}`, "");
  lines.push(note.body, "");
  return `${lines.join("\n")}\n`;
}

function sessionCitation(citation) {
  return {
    citation_id: citation.citation_id || "",
    id: citation.id || "",
    chapter_index: citation.chapter_index ?? null,
    chapter_id: citation.chapter_id || "",
    chapter_title: citation.chapter_title || "",
    section_path: citation.section_path || "",
    chunk_index: citation.chunk_index ?? null,
    score: citation.score ?? null,
    text: citation.text || ""
  };
}

function bookSummary(bookPackage) {
  return {
    identifier: bookPackage.book.identifier || "",
    title: bookPackage.book.title || "",
    dir: bookPackage.bookDir
  };
}

async function readRecords(dir, fileName) {
  const records = [];
  let entries = [];
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch (error) {
    if (error.code === "ENOENT") return records;
    throw error;
  }

  for (const entry of entries) {
    const path = entry.isDirectory() ? join(dir, entry.name, fileName) : join(dir, entry.name);
    if (!entry.isDirectory() && !entry.name.endsWith(fileName)) continue;
    try {
      records.push(JSON.parse(await readFile(path, "utf8")));
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
  }
  return records.sort((left, right) => String(right.created_at || "").localeCompare(String(left.created_at || "")));
}

function recordId(prefix, value, now) {
  const stamp = now.toISOString().replace(/[-:.]/g, "").slice(0, 15);
  return `${prefix}-${stamp}-${safeId(value)}`;
}

function safeId(value) {
  const normalized = String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return normalized || "untitled";
}
