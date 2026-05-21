import assert from "node:assert/strict";
import test from "node:test";

import { resolveExportCliOptions } from "../src/cli.js";

test("export CLI defaults to external Documents export directory", () => {
  const options = resolveExportCliOptions({
    args: [],
    env: {},
    homeDir: "/Users/tester"
  });

  assert.equal(options.outDir, "/Users/tester/Documents/AI_Learn_Assistant/exports");
});

test("export CLI --out overrides AI_LEARN_EXPORT_DIR", () => {
  const options = resolveExportCliOptions({
    args: ["--out", "~/Chosen"],
    env: { AI_LEARN_EXPORT_DIR: "~/Ignored" },
    homeDir: "/Users/tester"
  });

  assert.equal(options.outDir, "/Users/tester/Chosen");
});
