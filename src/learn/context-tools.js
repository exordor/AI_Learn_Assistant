import { readFile } from "node:fs/promises";
import { normalize, resolve } from "node:path";

import { migrateLegacyExports, resolveDefaultBookDir, resolveExportDir } from "../export-storage.js";
import { assessEvidence } from "./evidence.js";
import { loadBookPackage } from "./book-package.js";
import {
  createLabWorkspace,
  createStudySession,
  ensureStudyWorkspace,
  listStudySessions,
  recordLearningNote
} from "./study-workspace.js";
import { searchChunks } from "./search.js";

export const DEFAULT_STUDIES_DIR = "studies";

export async function createLearningContext({
  bookDir,
  exportDir,
  legacyExportDir = "exports",
  studiesDir = DEFAULT_STUDIES_DIR,
  env = process.env,
  migrate = true
} = {}) {
  const resolvedExportDir = resolveExportDir({ cliExportDir: exportDir, env });
  const migration = migrate
    ? await migrateLegacyExports({
        legacyDir: legacyExportDir,
        exportDir: resolvedExportDir
      })
    : emptyMigration();
  const initialBookDir = bookDir || env.AI_LEARN_BOOK_DIR || resolveDefaultBookDir(resolvedExportDir);
  const bookPackage = await loadBookPackage(initialBookDir);
  return createLearningContextFromPackage({
    bookPackage,
    exportDir: resolvedExportDir,
    migration,
    studiesDir
  });
}

export function createLearningContextFromPackage({
  bookPackage,
  exportDir = "",
  migration = emptyMigration(),
  studiesDir = DEFAULT_STUDIES_DIR
}) {
  let activeBookPackage = bookPackage;

  return {
    get bookPackage() {
      return activeBookPackage;
    },
    setBookPackage(nextBookPackage) {
      activeBookPackage = nextBookPackage;
    },
    bookInfo() {
      return serializeBookPackage(activeBookPackage, exportDir, migration, studiesDir);
    },
    searchChunks(args = {}) {
      return searchBookChunks(activeBookPackage, args);
    },
    getChunk(args = {}) {
      return getBookChunk(activeBookPackage, args);
    },
    async getChapter(args = {}) {
      return getBookChapter(activeBookPackage, args);
    },
    assessEvidence(args = {}) {
      return assessBookEvidence(activeBookPackage, args);
    },
    async createStudySession(args = {}) {
      return createStudySessionForBook(activeBookPackage, { studiesDir, ...args });
    },
    async createLabWorkspace(args = {}) {
      return createLabWorkspaceForBook(activeBookPackage, { studiesDir, ...args });
    },
    async recordLearningNote(args = {}) {
      return recordLearningNoteForBook(activeBookPackage, { studiesDir, ...args });
    },
    async listSessions(args = {}) {
      return listSessionsForBook(activeBookPackage, { studiesDir, ...args });
    }
  };
}

export function serializeBookPackage(bookPackage, exportDir = "", migration = emptyMigration(), studiesDir = DEFAULT_STUDIES_DIR) {
  return {
    book: bookPackage.book,
    summary: bookPackage.summary,
    storage: {
      bookDir: bookPackage.bookDir,
      exportDir,
      studiesDir: resolve(studiesDir),
      migration: {
        sourceDir: migration.sourceDir,
        targetDir: migration.targetDir,
        copied: migration.copied,
        skipped: migration.skipped,
        warnings: migration.warnings
      }
    },
    outputs: bookPackage.manifest.outputs || {},
    chapters: bookPackage.chapters.map((chapter) => ({
      index: chapter.index,
      id: chapter.id,
      title: chapter.title,
      path: chapter.content_path || chapter.path,
      compatibility_path: chapter.path,
      url: chapter.url || chapter.source_url || chapter.content_url || ""
    }))
  };
}

export function searchBookChunks(bookPackage, { query = "", limit = 8 } = {}) {
  const normalizedQuery = requireText(query, "query");
  const normalizedLimit = parseLimit(limit, 8);
  const citations = searchChunks(bookPackage.chunks, normalizedQuery, { limit: normalizedLimit });
  return {
    query: normalizedQuery,
    limit: normalizedLimit,
    evidence_quality: assessEvidence({ query: normalizedQuery, citations }),
    citations,
    results: citations
  };
}

export function getBookChunk(bookPackage, args = {}) {
  const chunk = findChunk(bookPackage, args);
  return {
    book: bookPackage.book,
    chunk: serializeChunk(chunk)
  };
}

export async function getBookChapter(bookPackage, args = {}) {
  const chapter = findChapter(bookPackage, args);
  const chapterPath = chapter.content_path || chapter.path;
  if (!chapterPath) {
    throw new Error("chapter does not include a readable path");
  }
  const filePath = resolveInside(bookPackage.bookDir, chapterPath);
  const text = await readFile(filePath, "utf8");
  return {
    book: bookPackage.book,
    chapter: {
      index: chapter.index,
      id: chapter.id,
      title: chapter.title,
      path: chapterPath,
      compatibility_path: chapter.path || "",
      source_url: chapter.source_url || "",
      content_url: chapter.content_url || "",
      sha256: chapter.sha256 || ""
    },
    text
  };
}

export function assessBookEvidence(bookPackage, { query = "", limit = 8, citations, chunk_ids: chunkIds } = {}) {
  const normalizedQuery = requireText(query, "query");
  const selectedCitations = Array.isArray(citations)
    ? citations
    : Array.isArray(chunkIds) && chunkIds.length
      ? buildCitationsForChunkIds(bookPackage, normalizedQuery, chunkIds)
      : searchChunks(bookPackage.chunks, normalizedQuery, { limit: parseLimit(limit, 8) });

  return {
    query: normalizedQuery,
    evidence_quality: assessEvidence({ query: normalizedQuery, citations: selectedCitations }),
    citations: selectedCitations
  };
}

export async function createStudySessionForBook(bookPackage, {
  studiesDir = DEFAULT_STUDIES_DIR,
  title = "",
  goal = "",
  query = "",
  limit = 6,
  chunk_ids: chunkIds = [],
  now = new Date()
} = {}) {
  const selected = query
    ? assessBookEvidence(bookPackage, { query, limit, chunk_ids: chunkIds })
    : { query: "", evidence_quality: null, citations: [] };

  const workspace = await ensureStudyWorkspace({ bookPackage, studiesDir });
  const session = await createStudySession({
    workspace,
    bookPackage,
    title,
    goal,
    query: selected.query,
    evidence: selected.evidence_quality,
    citations: selected.citations,
    now
  });

  return {
    workspace: workspaceSummary(workspace),
    session
  };
}

export async function createLabWorkspaceForBook(bookPackage, {
  studiesDir = DEFAULT_STUDIES_DIR,
  title = "",
  session_id: sessionId = "",
  description = "",
  now = new Date()
} = {}) {
  const workspace = await ensureStudyWorkspace({ bookPackage, studiesDir });
  const lab = await createLabWorkspace({
    workspace,
    bookPackage,
    title,
    sessionId,
    description,
    now
  });
  return {
    workspace: workspaceSummary(workspace),
    lab
  };
}

export async function recordLearningNoteForBook(bookPackage, {
  studiesDir = DEFAULT_STUDIES_DIR,
  title = "",
  body = "",
  session_id: sessionId = "",
  chunk_ids: chunkIds = [],
  now = new Date()
} = {}) {
  const workspace = await ensureStudyWorkspace({ bookPackage, studiesDir });
  const note = await recordLearningNote({
    workspace,
    bookPackage,
    title,
    body,
    sessionId,
    chunkIds,
    now
  });
  return {
    workspace: workspaceSummary(workspace),
    note
  };
}

export async function listSessionsForBook(bookPackage, { studiesDir = DEFAULT_STUDIES_DIR } = {}) {
  const workspace = await ensureStudyWorkspace({ bookPackage, studiesDir });
  return {
    workspace: workspaceSummary(workspace),
    ...(await listStudySessions({ workspace }))
  };
}

function buildCitationsForChunkIds(bookPackage, query, chunkIds) {
  const allSearchResults = searchChunks(bookPackage.chunks, query, { limit: Math.max(bookPackage.chunks.length, 1) });
  const byId = new Map(allSearchResults.map((citation) => [citation.id, citation]));

  return chunkIds.map((chunkId, index) => {
    const found = byId.get(chunkId);
    if (found) return { ...found, citation_id: `C${index + 1}` };
    const chunk = findChunk(bookPackage, { chunk_id: chunkId });
    return {
      citation_id: `C${index + 1}`,
      score: 0,
      matches: {},
      text_matches: {},
      title_matches: {},
      ...serializeChunk(chunk),
      preview: preview(chunk.text)
    };
  });
}

function findChunk(bookPackage, args) {
  const chunkId = args.chunk_id || args.id;
  if (chunkId) {
    const chunk = bookPackage.chunks.find((candidate) => candidate.id === chunkId);
    if (!chunk) throw new Error(`No chunk found for id ${chunkId}`);
    return chunk;
  }

  const hasChapterIndex = Number.isInteger(args.chapter_index);
  const hasChunkIndex = Number.isInteger(args.chunk_index);
  if (hasChunkIndex) {
    const chunk = bookPackage.chunks.find((candidate) => {
      if (candidate.chunk_index !== args.chunk_index) return false;
      if (args.chapter_id && candidate.chapter_id !== args.chapter_id) return false;
      if (hasChapterIndex && candidate.chapter_index !== args.chapter_index) return false;
      return true;
    });
    if (chunk) return chunk;
  }

  throw new Error("Provide chunk_id, id, or chunk_index with optional chapter_id/chapter_index");
}

function findChapter(bookPackage, args) {
  if (args.chapter_id || args.id) {
    const id = args.chapter_id || args.id;
    const chapter = bookPackage.chapters.find((candidate) => candidate.id === id);
    if (!chapter) throw new Error(`No chapter found for id ${id}`);
    return chapter;
  }
  if (Number.isInteger(args.chapter_index) || Number.isInteger(args.index)) {
    const index = Number.isInteger(args.chapter_index) ? args.chapter_index : args.index;
    const chapter = bookPackage.chapters.find((candidate) => candidate.index === index);
    if (!chapter) throw new Error(`No chapter found for index ${index}`);
    return chapter;
  }
  if (args.path) {
    const chapter = bookPackage.chapters.find((candidate) => candidate.content_path === args.path || candidate.path === args.path);
    if (!chapter) throw new Error(`No chapter found for path ${args.path}`);
    return chapter;
  }
  throw new Error("Provide chapter_id, id, chapter_index, index, or path");
}

function serializeChunk(chunk) {
  return {
    id: chunk.id,
    kind: chunk.kind || "source_chunk",
    book_id: chunk.book_id || "",
    book_ourn: chunk.book_ourn || "",
    chapter_index: chunk.chapter_index ?? null,
    chapter_id: chunk.chapter_id || "",
    chapter_title: chunk.chapter_title || "",
    chapter_path: chunk.chapter_path || "",
    section_id: chunk.section_id || "",
    section_title: chunk.section_title || "",
    section_path: chunk.section_path || "",
    chunk_index: chunk.chunk_index ?? null,
    source_url: chunk.source_url || "",
    content_url: chunk.content_url || "",
    sha256: chunk.sha256 || "",
    structural_tags: Array.isArray(chunk.structural_tags) ? chunk.structural_tags : [],
    has_code: chunk.has_code === true,
    has_image: chunk.has_image === true,
    asset_refs: Array.isArray(chunk.asset_refs) ? chunk.asset_refs : [],
    text: chunk.text
  };
}

function workspaceSummary(workspace) {
  return {
    bookId: workspace.bookId,
    dir: workspace.dir,
    agentsPath: workspace.agentsPath,
    sessionsDir: workspace.sessionsDir,
    notesDir: workspace.notesDir,
    labsDir: workspace.labsDir
  };
}

function parseLimit(value, fallback) {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return Math.min(parsed, 50);
}

function requireText(value, name) {
  const text = String(value || "").trim();
  if (!text) throw new Error(`${name} is required`);
  return text;
}

function resolveInside(rootDir, relativePath) {
  const root = resolve(rootDir);
  const cleaned = normalize(relativePath).replace(/^(\.\.(\/|\\|$))+/, "");
  const filePath = resolve(root, cleaned);
  if (filePath !== root && !filePath.startsWith(`${root}/`)) {
    throw new Error("File path is outside the book package");
  }
  return filePath;
}

function preview(text) {
  const normalized = String(text || "").replace(/\s+/g, " ").trim();
  return normalized.length > 320 ? `${normalized.slice(0, 319).trimEnd()}...` : normalized;
}

function emptyMigration() {
  return {
    sourceDir: "",
    targetDir: "",
    copied: [],
    skipped: [],
    warnings: []
  };
}
