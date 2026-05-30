import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const SKILL_PATH = "skills/multi-agent-book-learning/SKILL.md";
const TEMPLATES_PATH = "skills/multi-agent-book-learning/references/prompt-templates.md";

test("multi-agent book learning skill has concise trigger-only frontmatter", async () => {
  const skill = await readFile(SKILL_PATH, "utf8");
  const frontmatter = parseFrontmatter(skill);

  assert.equal(frontmatter.name, "multi-agent-book-learning");
  assert.match(frontmatter.description, /^Use when /);
  assert.ok(frontmatter.description.length < 500);
  assert.doesNotMatch(frontmatter.description, /\b(workflow|steps|process)\b/i);
});

test("multi-agent book learning skill preserves exporter and source-code boundaries", async () => {
  const skill = await readFile(SKILL_PATH, "utf8");

  assert.match(skill, /Do not read or inspect the website source code/);
  assert.match(skill, /exporter remains a pure export tool/);
  assert.match(skill, /selected chunks/);
  assert.match(skill, /book-first/);
  assert.match(skill, /supplemental/i);
});

test("prompt templates cover Codex MCP learning flow and optional legacy handoff", async () => {
  const templates = await readFile(TEMPLATES_PATH, "utf8");

  assert.match(templates, /manifest\.json/);
  assert.match(templates, /chunks\.jsonl/);
  assert.match(templates, /chapters\/\*\.md/);
  assert.match(templates, /codex/i);
  assert.match(templates, /npm run mcp/);
  assert.match(templates, /search_chunks/);
  assert.match(templates, /optional legacy/i);
});

test("skill documents evidence quality, practice contract, and command coverage", async () => {
  const skill = await readFile(SKILL_PATH, "utf8");
  const templates = await readFile(TEMPLATES_PATH, "utf8");

  assert.match(skill, /evidence quality gate/i);
  assert.match(skill, /strong \/ partial \/ insufficient/);
  assert.match(skill, /learning objective/i);
  assert.match(skill, /acceptance checks/i);
  assert.match(skill, /review rubric/i);
  assert.match(skill, /Codex is the learner/);
  assert.match(skill, /chunk IDs/);

  for (const command of ["serve", "search", "context", "session", "lab", "note", "sessions"]) {
    assert.match(templates, new RegExp(`learn -- ${command}`));
  }
  assert.match(templates, /npm run mcp/);
  assert.match(templates, /curl/);
  assert.match(templates, /--json/);
});

test("AGENTS documents the repository skill draft location", async () => {
  const agents = await readFile("AGENTS.md", "utf8");

  assert.match(agents, /skills\/multi-agent-book-learning/);
});

function parseFrontmatter(markdown) {
  const match = /^---\n([\s\S]*?)\n---/.exec(markdown);
  assert.ok(match, "SKILL.md must start with YAML frontmatter");

  return Object.fromEntries(
    match[1]
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const separator = line.indexOf(":");
        assert.notEqual(separator, -1, `Invalid frontmatter line: ${line}`);
        return [line.slice(0, separator), line.slice(separator + 1).trim().replace(/^"|"$/g, "")];
      })
  );
}
