import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

import { resolveDefaultBookDir, resolveExportDir } from "../export-storage.js";
import { createLearningContext } from "./context-tools.js";

export const DEFAULT_BOOK_DIR = resolveDefaultBookDir(resolveExportDir());
export const DEFAULT_HOST = "127.0.0.1";
export const DEFAULT_PORT = 5179;

const COMMANDS = new Set(["serve", "search", "context", "session", "lab", "note", "sessions", "handoff", "practice", "review"]);
const LEGACY_CONTEXT_COMMANDS = new Set(["handoff", "practice", "review"]);

export function parseLearnArgs(args) {
  const [first, ...rest] = args;
  const command = first && COMMANDS.has(first) ? first : "serve";
  const optionArgs = command === "serve" && first !== "serve" ? args : rest;
  return {
    command,
    options: parseOptions(optionArgs)
  };
}

export async function runLearnCommand(parsed) {
  if (parsed.command === "serve") {
    throw new Error("serve command is handled by src/learn/cli.js");
  }

  const options = parsed.options;
  const context = await createLearningContext({
    bookDir: options.book,
    exportDir: options.exportDir,
    studiesDir: options.studiesDir,
    migrate: false
  });

  if (parsed.command === "search") {
    const query = requireOption(options.query, "--query is required for search");
    return {
      command: "search",
      ...context.searchChunks({ query, limit: options.limit || 8 })
    };
  }

  if (parsed.command === "sessions") {
    return {
      command: "sessions",
      ...(await context.listSessions())
    };
  }

  if (parsed.command === "lab") {
    return {
      command: "lab",
      ...(await context.createLabWorkspace({
        title: options.title || options.goal || "Lab workspace",
        session_id: options.sessionId || "",
        description: options.description || options.goal || ""
      }))
    };
  }

  if (parsed.command === "note") {
    const body = options.body || (options.noteFile ? await readFile(resolve(options.noteFile), "utf8") : "");
    return {
      command: "note",
      ...(await context.recordLearningNote({
        title: options.title || "Learning note",
        body,
        session_id: options.sessionId || "",
        chunk_ids: options.chunkIds
      }))
    };
  }

  const query = resolveContextQuery(parsed.command, options);
  const legacy = LEGACY_CONTEXT_COMMANDS.has(parsed.command);
  return {
    command: legacy ? parsed.command : "context",
    legacy,
    warnings: legacy
      ? [`${parsed.command} is legacy compatibility. It now writes a local Codex context/session file and does not run Claude Code or any external model.`]
      : [],
    ...(await context.createStudySession({
      title: options.title || titleForContextCommand(parsed.command, query),
      goal: options.goal || "",
      query,
      limit: options.limit || 6,
      chunk_ids: options.chunkIds
    }))
  };
}

export function formatLearnResult(result, { json = false } = {}) {
  if (json) return `${JSON.stringify(result, null, 2)}\n`;

  if (result.command === "search") return formatSearchResult(result);
  if (result.command === "sessions") return formatSessionsResult(result);
  if (result.command === "lab") return formatLabResult(result);
  if (result.command === "note") return formatNoteResult(result);
  return formatContextResult(result);
}

function parseOptions(args) {
  const options = {
    chunkIds: []
  };
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === "--json") {
      options.json = true;
    } else if (arg === "--dry-run") {
      options.dryRun = true;
    } else if (arg === "--book") {
      options.book = args[++index];
    } else if (arg === "--export-dir") {
      options.exportDir = args[++index];
    } else if (arg === "--studies-dir") {
      options.studiesDir = args[++index];
    } else if (arg === "--host") {
      options.host = args[++index];
    } else if (arg === "--port") {
      options.port = parsePositiveInteger(args[++index], "--port");
    } else if (arg === "--query") {
      options.query = args[++index];
    } else if (arg === "--limit") {
      options.limit = parsePositiveInteger(args[++index], "--limit");
    } else if (arg === "--question") {
      options.question = args[++index];
    } else if (arg === "--goal") {
      options.goal = args[++index];
    } else if (arg === "--topic") {
      options.topic = args[++index];
    } else if (arg === "--title") {
      options.title = args[++index];
    } else if (arg === "--session-id") {
      options.sessionId = args[++index];
    } else if (arg === "--description") {
      options.description = args[++index];
    } else if (arg === "--body") {
      options.body = args[++index];
    } else if (arg === "--note-file" || arg === "--attempt-file") {
      options.noteFile = args[++index];
    } else if (arg === "--chunk-id") {
      options.chunkIds.push(args[++index]);
    } else if (arg === "--model") {
      options.legacyModel = args[++index];
    } else if (arg === "--help" || arg === "-h") {
      options.help = true;
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }
  return options;
}

function formatSearchResult(result) {
  const lines = [
    "# Learning Chunk Search",
    "",
    `Query: ${result.query}`,
    `Evidence quality: ${result.evidence_quality.quality} (${Math.round(result.evidence_quality.coverage * 100)}% token coverage)`,
    ""
  ];
  appendCitations(lines, result.citations || result.results || []);
  return `${lines.join("\n")}\n`;
}

function formatContextResult(result) {
  const session = result.session;
  const lines = [
    `# ${result.legacy ? "Legacy Local Context" : "Codex Local Context"}`,
    "",
    `Session: ${session.id}`,
    `Book: ${session.book.title || session.book.identifier}`,
    `Context file: ${session.paths.context_markdown}`,
    `Session file: ${session.paths.session_json}`,
    `Workspace: ${result.workspace.dir}`,
    ""
  ];
  if (session.evidence_quality) {
    lines.push(
      `Evidence quality: ${session.evidence_quality.quality} (${Math.round(session.evidence_quality.coverage * 100)}% token coverage)`,
      ""
    );
  }
  appendCitations(lines, session.citations || []);
  appendWarnings(lines, result.warnings || []);
  return `${lines.join("\n")}\n`;
}

function formatLabResult(result) {
  return [
    "# Lab Workspace",
    "",
    `Lab: ${result.lab.id}`,
    `Path: ${result.lab.paths.dir}`,
    `README: ${result.lab.paths.readme}`,
    ""
  ].join("\n");
}

function formatNoteResult(result) {
  return [
    "# Learning Note",
    "",
    `Note: ${result.note.id}`,
    `Markdown: ${result.note.paths.markdown}`,
    `JSON: ${result.note.paths.note_json}`,
    ""
  ].join("\n");
}

function formatSessionsResult(result) {
  const lines = [
    "# Study Workspace",
    "",
    `Workspace: ${result.workspace.dir}`,
    `Sessions: ${result.sessions.length}`,
    `Notes: ${result.notes.length}`,
    `Labs: ${result.labs.length}`,
    ""
  ];
  for (const session of result.sessions) {
    lines.push(`- ${session.id}: ${session.title}`);
  }
  if (result.sessions.length) lines.push("");
  return `${lines.join("\n")}\n`;
}

function appendCitations(lines, citations) {
  if (!citations.length) {
    lines.push("No selected chunks.", "");
    return;
  }
  lines.push("## Selected Chunks", "");
  for (const citation of citations) {
    lines.push(
      `### [${citation.citation_id}] ${citation.chapter_title || citation.chapter_id}`,
      `id=${citation.id}; chapter_index=${formatIndex(citation.chapter_index)}; chunk_index=${formatIndex(citation.chunk_index)}; score=${formatIndex(citation.score)}`,
      "",
      citation.preview || citation.text,
      ""
    );
  }
}

function appendWarnings(lines, warnings) {
  if (!warnings.length) return;
  lines.push("## Warnings", "", ...warnings.map((warning) => `- ${warning}`), "");
}

function parsePositiveInteger(value, name) {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(`${name} must be a positive integer`);
  }
  return parsed;
}

function resolveContextQuery(command, options) {
  if (options.query) return options.query;
  if (command === "practice") return requireOption(options.topic, "--topic is required for practice");
  if (command === "review") return requireOption(options.question, "--question is required for review");
  if (command === "session") return options.question || options.topic || options.goal || "";
  return requireOption(options.question || options.topic, "--query or --question is required");
}

function titleForContextCommand(command, query) {
  if (command === "practice") return `Practice context: ${query}`;
  if (command === "review") return `Review context: ${query}`;
  if (command === "handoff") return `Legacy handoff context: ${query}`;
  return query ? `Study context: ${query}` : "Study session";
}

function requireOption(value, message) {
  const text = String(value || "").trim();
  if (!text) throw new Error(message);
  return text;
}

function formatIndex(value) {
  return Number.isInteger(value) ? value : value ?? "-";
}
