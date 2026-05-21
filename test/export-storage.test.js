import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import { migrateLegacyExports, resolveExportDir } from "../src/export-storage.js";

test("resolves default export dir under Documents", () => {
  assert.equal(
    resolveExportDir({ env: {}, homeDir: "/Users/tester" }),
    "/Users/tester/Documents/AI_Learn_Assistant/exports"
  );
});

test("AI_LEARN_EXPORT_DIR overrides the default export dir", () => {
  assert.equal(
    resolveExportDir({ env: { AI_LEARN_EXPORT_DIR: "~/Books" }, homeDir: "/Users/tester" }),
    "/Users/tester/Books"
  );
});

test("CLI export dir overrides AI_LEARN_EXPORT_DIR", () => {
  assert.equal(
    resolveExportDir({
      cliExportDir: "~/Chosen",
      env: { AI_LEARN_EXPORT_DIR: "~/Ignored" },
      homeDir: "/Users/tester"
    }),
    "/Users/tester/Chosen"
  );
});

test("migrates legacy exports without deleting or overwriting", async () => {
  const dir = await mkdtemp(join(tmpdir(), "export-storage-"));
  const legacyDir = join(dir, "project", "exports");
  const targetDir = join(dir, "external", "exports");
  try {
    await mkdir(join(legacyDir, "book-a"), { recursive: true });
    await writeFile(join(legacyDir, "book-a", "manifest.json"), "legacy-a", "utf8");
    await mkdir(join(legacyDir, "book-b"), { recursive: true });
    await writeFile(join(legacyDir, "book-b", "manifest.json"), "legacy-b", "utf8");

    await mkdir(join(targetDir, "book-b"), { recursive: true });
    await writeFile(join(targetDir, "book-b", "manifest.json"), "target-b", "utf8");

    const result = await migrateLegacyExports({ legacyDir, exportDir: targetDir });

    assert.deepEqual(result.copied, ["book-a"]);
    assert.deepEqual(result.skipped, ["book-b"]);
    assert.equal(await readFile(join(targetDir, "book-a", "manifest.json"), "utf8"), "legacy-a");
    assert.equal(await readFile(join(targetDir, "book-b", "manifest.json"), "utf8"), "target-b");
    assert.equal(await readFile(join(legacyDir, "book-a", "manifest.json"), "utf8"), "legacy-a");
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
