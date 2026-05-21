import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

import { resolveDefaultBookDir, resolveExportDir } from "../export-storage.js";
import { buildClaudeCommand, runClaudeCode } from "./agent-runner.js";
import { assessEvidence } from "./evidence.js";
import { loadBookPackage } from "./book-package.js";
import { buildLearningPrompt } from "./prompt-templates.js";
import { searchChunks } from "./search.js";

export const DEFAULT_BOOK_DIR = resolveDefaultBookDir(resolveExportDir());
export const DEFAULT_HOST = "127.0.0.1";
export const DEFAULT_PORT = 5179;
export const DEFAULT_MODEL = "glm-5v-turbo";

const COMMANDS = new Set(["serve", "search", "handoff", "practice", "review"]);

export function parseLearnArgs(args) {
  const [first, ...rest] = args;
  const command = first && COMMANDS.has(first) ? first : "serve";
  const optionArgs = command === "serve" && first !== "serve" ? args : rest;
  return {
    command,
    options: parseOptions(optionArgs)
  };
}

export async function runLearnCommand(parsed, { agentRunner = runClaudeCode } = {}) {
  if (parsed.command === "serve") {
    throw new Error("serve command is handled by src/learn/cli.js");
  }

  const options = parsed.options;
  const bookPackage = await loadBookPackage(options.book || DEFAULT_BOOK_DIR);
  const query = resolveQuery(parsed.command, options);
  const limit = options.limit || 6;
  const citations = searchChunks(bookPackage.chunks, query, { limit });
  const promptCitations = selectPromptCitations(citations);
  const evidence = assessEvidence({ query, citations: promptCitations });
  const base = {
    command: parsed.command,
    book: {
      identifier: bookPackage.book.identifier,
      title: bookPackage.book.title,
      dir: bookPackage.bookDir
    },
    query,
    evidence_quality: evidence,
    citations: parsed.command === "search" ? citations : promptCitations,
    prompt: "",
    agent_command: null,
    agent_output: null,
    warnings: []
  };

  if (parsed.command === "search") {
    return base;
  }

  const attemptText = parsed.command === "review" ? await readAttemptFile(options.attemptFile) : "";
  const prompt = buildLearningPrompt({
    mode: parsed.command,
    book: bookPackage.book,
    query,
    question: options.question,
    goal: options.goal,
    topic: options.topic,
    citations: promptCitations,
    evidence,
    attemptText
  });
  const command = buildClaudeCommand({ model: options.model || DEFAULT_MODEL });
  const result = {
    ...base,
    prompt,
    agent_command: command
  };

  if (options.dryRun) {
    return result;
  }

  try {
    result.agent_output = await agentRunner({ prompt, command });
  } catch (error) {
    result.warnings.push(error.message);
  }
  return result;
}

export function formatLearnResult(result, { json = false } = {}) {
  if (json) return `${JSON.stringify(result, null, 2)}\n`;

  const lines = [
    `# ${titleForCommand(result.command)}`,
    "",
    `Book: ${result.book.title || result.book.identifier}`,
    `Query: ${result.query}`,
    `Evidence quality: ${result.evidence_quality.quality} (${Math.round(result.evidence_quality.coverage * 100)}% token coverage)`,
    ""
  ];

  if (result.citations.length) {
    lines.push("## Selected Chunks", "");
    for (const citation of result.citations) {
      lines.push(
        `### [${citation.citation_id}] ${citation.chapter_title || citation.chapter_id}`,
        `chapter_index=${citation.chapter_index}; chunk_index=${citation.chunk_index}; score=${citation.score}`,
        "",
        citation.preview || citation.text,
        ""
      );
    }
  } else {
    lines.push("No selected chunks.", "");
  }

  if (result.agent_command) {
    lines.push("## Claude Command", "", "```bash", shellQuote(result.agent_command), "```", "");
  }
  if (result.prompt) {
    lines.push("## Prompt", "", "```text", result.prompt, "```", "");
  }
  if (result.agent_output) {
    lines.push("## Agent Output", "", result.agent_output, "");
  }
  if (result.warnings.length) {
    lines.push("## Warnings", "", ...result.warnings.map((warning) => `- ${warning}`), "");
  }
  return `${lines.join("\n")}\n`;
}

function parseOptions(args) {
  const options = {};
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
    } else if (arg === "--model") {
      options.model = args[++index];
    } else if (arg === "--attempt-file") {
      options.attemptFile = args[++index];
    } else if (arg === "--help" || arg === "-h") {
      options.help = true;
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }
  return options;
}

function parsePositiveInteger(value, name) {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(`${name} must be a positive integer`);
  }
  return parsed;
}

function resolveQuery(command, options) {
  if (options.query) return options.query;
  if (command === "practice") {
    if (!options.topic) throw new Error("--topic is required for practice");
    return options.topic;
  }
  if (command === "review") {
    if (!options.question) throw new Error("--question is required for review");
    return options.question;
  }
  if (!options.question) throw new Error("--question is required");
  return options.question;
}

function selectPromptCitations(citations) {
  const textMatched = citations.filter((citation) => Object.keys(citation.text_matches || {}).length > 0);
  return textMatched.length ? textMatched : citations;
}

async function readAttemptFile(attemptFile) {
  if (!attemptFile) throw new Error("--attempt-file is required for review");
  return readFile(resolve(attemptFile), "utf8");
}

function titleForCommand(command) {
  if (command === "search") return "Learning Chunk Search";
  if (command === "practice") return "Learning Practice Handoff";
  if (command === "review") return "Learning Review Handoff";
  return "Learning Handoff";
}

function shellQuote(command) {
  return command.map((part) => /^[a-zA-Z0-9_./:-]+$/.test(part) ? part : JSON.stringify(part)).join(" ");
}
