#!/usr/bin/env node
import { exportBook } from "./exporter.js";

const DEFAULT_BOOK_URL = "http://127.0.0.1:8081/library/view/building-applications-with/9781098176495/";

async function main() {
  const [command, ...args] = process.argv.slice(2);
  if (command !== "export") {
    printUsage();
    process.exitCode = 1;
    return;
  }

  const options = parseArgs(args);
  const result = await exportBook({
    bookUrl: options.url || DEFAULT_BOOK_URL,
    outDir: options.out || "exports",
    chunkMaxChars: options.chunkChars ? Number(options.chunkChars) : 3500,
    resume: options.resume === true
  });

  console.log(
    JSON.stringify(
      {
        exportDir: result.exportDir,
        manifestPath: result.manifestPath,
        chapterCount: result.chapterCount,
        chunkCount: result.chunkCount
      },
      null,
      2
    )
  );
}

function parseArgs(args) {
  const options = {};
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === "--resume") {
      options.resume = true;
      continue;
    }
    if (arg === "--url" || arg === "--out" || arg === "--chunk-chars") {
      const value = args[index + 1];
      if (!value) throw new Error(`${arg} requires a value`);
      const key = arg.slice(2).replace(/-([a-z])/g, (_match, letter) => letter.toUpperCase());
      options[key] = value;
      index += 1;
      continue;
    }
    throw new Error(`Unknown argument: ${arg}`);
  }
  return options;
}

function printUsage() {
  console.error(`Usage:
  npm run export:book -- [--url <book-url>] [--out <dir>] [--chunk-chars <n>] [--resume]

Defaults:
  --url ${DEFAULT_BOOK_URL}
  --out exports
  --chunk-chars 3500`);
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
