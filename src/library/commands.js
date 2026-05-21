import { LibraryDiscoveryClient, DEFAULT_LIBRARY_ORIGIN } from "./client.js";
import { recommendLibraryBooks } from "./recommender.js";
import { buildSearchSummary } from "./ranking.js";

const COMMANDS = new Set(["search", "recommend"]);

export function parseLibraryArgs(args) {
  const [command, ...rest] = args;
  if (!COMMANDS.has(command)) {
    throw new Error("Expected command: search or recommend");
  }
  return {
    command,
    options: parseOptions(rest)
  };
}

export async function runLibraryCommand(parsed, { fetchImpl = globalThis.fetch, env = process.env, modelClient = null } = {}) {
  const options = parsed.options;
  if (!options.query) throw new Error("--query is required");

  const client = new LibraryDiscoveryClient({
    origin: options.origin || DEFAULT_LIBRARY_ORIGIN,
    fetchImpl
  });
  const search = await client.searchBooks(options.query, {
    limit: options.limit || 10,
    withToc: options.withToc
  });

  if (parsed.command === "search") {
    return {
      ...search,
      rule_summary: buildSearchSummary({
        query: search.query,
        results: search.results,
        total: search.total
      }),
      ai_summary: "",
      recommended_order: [],
      warnings: search.warnings
    };
  }

  return recommendLibraryBooks({
    query: options.query,
    results: search.results,
    env,
    fetchImpl,
    modelClient
  });
}

export function formatLibraryResult(result, { json = false } = {}) {
  if (json) return `${JSON.stringify(result, null, 2)}\n`;

  const lines = [`# Website Book Search`, "", `Query: ${result.query}`, ""];
  if (result.rule_summary) lines.push(result.rule_summary, "");
  if (result.ai_summary) lines.push("## AI Summary", "", result.ai_summary, "");
  if (result.recommended_order?.length) {
    lines.push("## Recommended Reading Order", "");
    for (const item of result.recommended_order) {
      lines.push(`${item.rank}. ${item.title} - ${item.reason}`);
    }
    lines.push("");
  }

  lines.push("## Results", "");
  for (const book of result.results || []) {
    lines.push(
      `### ${book.title}`,
      [
        book.authors.length ? `Authors: ${book.authors.join(", ")}` : "",
        book.publishers.length ? `Publisher: ${book.publishers.join(", ")}` : "",
        book.issued ? `Issued: ${book.issued.slice(0, 10)}` : "",
        book.page_count ? `Pages: ${book.page_count}` : ""
      ].filter(Boolean).join(" | "),
      "",
      book.description,
      "",
      `URL: ${book.absolute_web_url}`,
      `Export: \`${book.export_command}\``,
      ""
    );
    if (book.toc_headings?.length) {
      lines.push(`TOC: ${book.toc_headings.slice(0, 8).join(" / ")}`, "");
    }
  }
  if (result.warnings?.length) {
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
    } else if (arg === "--with-toc") {
      options.withToc = true;
    } else if (arg === "--query") {
      options.query = args[++index];
    } else if (arg === "--limit") {
      options.limit = parsePositiveInteger(args[++index], "--limit");
    } else if (arg === "--origin") {
      options.origin = args[++index];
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
