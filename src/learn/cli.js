import { formatLearnResult, parseLearnArgs, DEFAULT_HOST, DEFAULT_PORT, runLearnCommand } from "./commands.js";
import { resolveDefaultBookDir, resolveExportDir } from "../export-storage.js";
import { createLearningServer } from "./server.js";

async function main() {
  const parsed = parseLearnArgs(process.argv.slice(2));
  if (parsed.options.help) {
    printHelp();
    return;
  }

  if (parsed.command !== "serve") {
    const result = await runLearnCommand(parsed);
    process.stdout.write(formatLearnResult(result, { json: parsed.options.json }));
    return;
  }

  const options = parsed.options;
  const exportDir = resolveExportDir({ cliExportDir: options.exportDir });
  const bookDir = options.book || resolveDefaultBookDir(exportDir);
  const host = options.host || DEFAULT_HOST;
  const port = options.port || DEFAULT_PORT;

  const server = await createLearningServer({ bookDir, exportDir });
  await new Promise((resolveListen) => server.listen(port, host, resolveListen));

  const address = server.address();
  const actualPort = typeof address === "object" && address ? address.port : port;
  console.log(`Learning assistant running at http://${host}:${actualPort}`);
  console.log(`Book package: ${bookDir}`);
  console.log(`Export root: ${exportDir}`);

  const close = async () => {
    await new Promise((resolveClose) => server.close(resolveClose));
    process.exit(0);
  };
  process.on("SIGINT", close);
  process.on("SIGTERM", close);
}

function printHelp() {
  console.log(`Usage:
  npm run learn -- --book <book-dir> --port 5179
  npm run learn -- serve --book <book-dir> --export-dir ~/Documents/AI_Learn_Assistant/exports --port 5179
  npm run learn -- search --book <book-dir> --query "agent tool use" [--limit 6] [--json]
  npm run learn -- handoff --book <book-dir> --question "..." [--goal "..."] [--dry-run] [--json]
  npm run learn -- practice --book <book-dir> --topic "..." [--dry-run] [--json]
  npm run learn -- review --book <book-dir> --question "..." --attempt-file attempt.md [--dry-run] [--json]

Options:
  --book <dir>   Exported book package directory
  --export-dir <dir>  Export root for one-click exports, default ~/Documents/AI_Learn_Assistant/exports
  --port <port>  Local server port, default ${DEFAULT_PORT}
  --host <host>  Bind host, default ${DEFAULT_HOST}
  --model <name> Claude Code model, default glm-5v-turbo

For parseable JSON through npm, use:
  npm --silent run learn -- search --book <book-dir> --query "agent tool use" --json
`);
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
