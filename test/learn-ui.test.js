import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("website book search UI supports one-click export and reload", async () => {
  const html = await readFile("public/learn/index.html", "utf8");
  const app = await readFile("public/learn/app.js", "utf8");

  assert.match(html, /data-i18n="libraryTitle"/);
  assert.match(html, /data-language="zh"/);
  assert.match(html, /data-language="en"/);
  assert.match(html, /id="export-root"/);
  assert.match(html, /id="evidence-quality"/);
  assert.match(html, /id="create-session-button"/);
  assert.match(html, /id="sessions"/);
  assert.match(html, /href="\/favicon\.ico"/);
  assert.match(app, /\/api\/library\/export/);
  assert.match(app, /\/api\/sessions/);
  assert.doesNotMatch(app, /\/api\/ask/);
  assert.match(app, /translations/);
  assert.match(app, /setLanguage/);
  assert.match(app, /renderEvidenceQuality/);
  assert.match(app, /renderSessions/);
  assert.match(app, /exportButton/);
  assert.match(app, /storage\?\.exportDir/);
  assert.match(app, /loadBook\(\)/);
  assert.match(app, /exportDir/);
});
