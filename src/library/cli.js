#!/usr/bin/env node
import { formatLibraryResult, parseLibraryArgs, runLibraryCommand } from "./commands.js";

async function main() {
  const args = process.argv.slice(2);
  if (args.length === 0 || args.includes("--help") || args.includes("-h")) {
    printHelp();
    return;
  }

  const parsed = parseLibraryArgs(args);
  const result = await runLibraryCommand(parsed);
  process.stdout.write(formatLibraryResult(result, { json: parsed.options.json }));
}

function printHelp() {
  console.log(`Usage:
  npm run library -- search --query "ai agents" --limit 10 [--with-toc] [--json]
  npm run library -- recommend --query "ai agents" --limit 10 --with-toc [--json]

Options:
  --query <text>   Website library search query
  --limit <n>      Number of search results, default 10
  --with-toc       Enrich results with table-of-contents headings
  --origin <url>   Website origin, default http://127.0.0.1:8081
  --json           Output JSON
`);
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
