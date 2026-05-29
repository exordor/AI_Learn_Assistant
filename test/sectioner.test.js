import assert from "node:assert/strict";
import test from "node:test";

import { parseMarkdownBlocks, parseMarkdownSections } from "../src/sectioner.js";

test("parses Markdown headings into a deterministic section hierarchy", () => {
  const sections = parseMarkdownSections(
    [
      "# Chapter",
      "",
      "Opening paragraph.",
      "",
      "## Install",
      "",
      "Install text.",
      "",
      "### Flags",
      "",
      "Flag text."
    ].join("\n")
  );

  assert.deepEqual(
    sections.map((section) => section.section_path),
    ["Chapter", "Chapter > Install", "Chapter > Install > Flags"]
  );
  assert.equal(sections[1].heading_level, 2);
  assert.equal(sections[2].id, "chapter-install-flags");
});

test("does not treat headings inside fenced code blocks as sections", () => {
  const sections = parseMarkdownSections(
    [
      "# Chapter",
      "",
      "```md",
      "# Not a Section",
      "```",
      "",
      "## Real Section",
      "",
      "Body."
    ].join("\n")
  );

  assert.deepEqual(
    sections.map((section) => section.section_path),
    ["Chapter", "Chapter > Real Section"]
  );
  assert.equal(sections[0].blocks.some((block) => block.type === "code"), true);
});

test("detects tables as atomic Markdown blocks", () => {
  const blocks = parseMarkdownBlocks(
    [
      "| Name | Value |",
      "|---|---|",
      "| alpha | beta |",
      "",
      "after"
    ].join("\n")
  );

  assert.equal(blocks[0].type, "table");
  assert.match(blocks[0].text, /\| alpha \| beta \|/);
  assert.equal(blocks[1].type, "paragraph");
});
