import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("website book search UI supports one-click export and reload", async () => {
  const html = await readFile("public/learn/index.html", "utf8");
  const app = await readFile("public/learn/app.js", "utf8");

  assert.match(html, /Search Website Books/);
  assert.match(html, /id="export-root"/);
  assert.match(html, /id="evidence-quality"/);
  assert.match(html, /href="\/favicon\.ico"/);
  assert.match(app, /\/api\/library\/export/);
  assert.match(app, /renderEvidenceQuality/);
  assert.match(app, /Export/);
  assert.match(app, /storage\?\.exportDir/);
  assert.match(app, /loadBook\(\)/);
  assert.match(app, /exportDir/);
});
