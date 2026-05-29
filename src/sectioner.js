export function parseMarkdownSections(markdown, { defaultTitle = "" } = {}) {
  const normalized = normalizeMarkdown(markdown);
  const blocks = parseMarkdownBlocks(normalized);
  if (blocks.length === 0) return [];

  const root = createSection({
    id: "root",
    title: defaultTitle,
    path: defaultTitle ? [defaultTitle] : [],
    headingLevel: 0,
    charStart: blocks[0].start
  });
  const sections = [];
  const stack = [];
  const idCounts = new Map();
  let current = root;

  for (const block of blocks) {
    if (block.type === "heading") {
      while (stack.length && stack[stack.length - 1].level >= block.heading_level) {
        stack.pop();
      }

      const path = [...stack.map((item) => item.title), block.title];
      const id = uniqueId(slugify(path.join(" "), `section-${sections.length + 1}`), idCounts);
      current = createSection({
        id,
        title: block.title,
        path,
        headingLevel: block.heading_level,
        charStart: block.start
      });
      current.blocks.push(block);
      current.char_end = block.end;
      sections.push(current);
      stack.push({ level: block.heading_level, title: block.title, id });
      continue;
    }

    current.blocks.push(block);
    current.char_end = block.end;
  }

  const result = root.blocks.length > 0 ? [root, ...sections] : sections;
  return result.map((section) => ({
    ...section,
    section_path: section.path.join(" > "),
    char_end: section.char_end ?? section.char_start
  }));
}

export function parseMarkdownBlocks(markdown) {
  const source = normalizeMarkdown(markdown);
  if (!source.trim()) return [];

  const lines = splitLinesWithOffsets(source);
  const blocks = [];
  let index = 0;

  while (index < lines.length) {
    const line = lines[index];
    if (!line || line.text.trim() === "") {
      index += 1;
      continue;
    }

    const fence = parseFenceStart(line.text);
    if (fence) {
      const start = line.start;
      let endIndex = index + 1;
      while (endIndex < lines.length && !isFenceEnd(lines[endIndex].text, fence)) {
        endIndex += 1;
      }
      if (endIndex < lines.length) endIndex += 1;
      blocks.push(makeBlock(source, "code", start, lines[endIndex - 1].end, {
        language: fence.language
      }));
      index = endIndex;
      continue;
    }

    const heading = parseHeading(line.text);
    if (heading) {
      blocks.push(makeBlock(source, "heading", line.start, line.end, {
        heading_level: heading.level,
        title: heading.title
      }));
      index += 1;
      continue;
    }

    if (isTableStart(lines, index)) {
      const start = line.start;
      let endIndex = index + 2;
      while (endIndex < lines.length && isTableContinuation(lines[endIndex].text)) {
        endIndex += 1;
      }
      blocks.push(makeBlock(source, "table", start, lines[endIndex - 1].end));
      index = endIndex;
      continue;
    }

    if (isListStart(line.text)) {
      const start = line.start;
      let endIndex = index + 1;
      while (endIndex < lines.length && lines[endIndex].text.trim() !== "") {
        if (isBlockBoundary(lines, endIndex)) break;
        endIndex += 1;
      }
      blocks.push(makeBlock(source, "list", start, lines[endIndex - 1].end));
      index = endIndex;
      continue;
    }

    if (/^\s{0,3}>/.test(line.text)) {
      const start = line.start;
      let endIndex = index + 1;
      while (endIndex < lines.length && /^\s{0,3}>/.test(lines[endIndex].text)) {
        endIndex += 1;
      }
      blocks.push(makeBlock(source, "blockquote", start, lines[endIndex - 1].end));
      index = endIndex;
      continue;
    }

    const start = line.start;
    let endIndex = index + 1;
    while (endIndex < lines.length && lines[endIndex].text.trim() !== "") {
      if (isBlockBoundary(lines, endIndex)) break;
      endIndex += 1;
    }
    const block = makeBlock(source, "paragraph", start, lines[endIndex - 1].end);
    blocks.push({
      ...block,
      type: markdownImageOnly(block.text) ? "image" : "paragraph"
    });
    index = endIndex;
  }

  return blocks.filter((block) => block.text.length > 0);
}

export function normalizeMarkdown(value) {
  return String(value || "").replace(/\r\n/g, "\n").replace(/\r/g, "\n").trim();
}

function createSection({ id, title, path, headingLevel, charStart }) {
  return {
    id,
    title: title || "",
    path,
    heading_level: headingLevel,
    char_start: charStart,
    char_end: charStart,
    blocks: []
  };
}

function splitLinesWithOffsets(source) {
  const lines = [];
  let start = 0;
  const parts = source.split("\n");
  for (const [index, text] of parts.entries()) {
    const end = start + text.length;
    lines.push({ text, start, end });
    start = end + (index < parts.length - 1 ? 1 : 0);
  }
  return lines;
}

function parseFenceStart(line) {
  const match = String(line || "").match(/^\s*(`{3,}|~{3,})\s*([^`]*)$/);
  if (!match) return null;
  return {
    marker: match[1][0],
    length: match[1].length,
    language: String(match[2] || "").trim().split(/\s+/)[0] || ""
  };
}

function isFenceEnd(line, fence) {
  const escaped = fence.marker === "`" ? "`" : "~";
  const pattern = new RegExp(`^\\s*${escaped}{${fence.length},}\\s*$`);
  return pattern.test(line);
}

function parseHeading(line) {
  const match = String(line || "").match(/^(#{1,6})\s+(.+?)(?:\s+#+)?\s*$/);
  if (!match) return null;
  return {
    level: match[1].length,
    title: stripInlineMarkdown(match[2])
  };
}

function isTableStart(lines, index) {
  return Boolean(
    lines[index + 1] &&
    hasTablePipe(lines[index].text) &&
    isTableSeparator(lines[index + 1].text)
  );
}

function isTableContinuation(line) {
  return String(line || "").trim() !== "" && hasTablePipe(line);
}

function hasTablePipe(line) {
  return String(line || "").includes("|");
}

function isTableSeparator(line) {
  const cells = String(line || "")
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((cell) => cell.trim());
  return cells.length >= 2 && cells.every((cell) => /^:?-{3,}:?$/.test(cell));
}

function isListStart(line) {
  return /^\s{0,3}(?:[-+*]\s+|\d+[.)]\s+)/.test(line);
}

function isBlockBoundary(lines, index) {
  const line = lines[index];
  if (!line || line.text.trim() === "") return true;
  return Boolean(parseFenceStart(line.text) || parseHeading(line.text) || isTableStart(lines, index));
}

function makeBlock(source, type, start, end, extra = {}) {
  const raw = source.slice(start, end);
  const leading = raw.match(/^\s*/)?.[0].length || 0;
  const trailing = raw.match(/\s*$/)?.[0].length || 0;
  const adjustedStart = start + leading;
  const adjustedEnd = Math.max(adjustedStart, end - trailing);
  return {
    type,
    start: adjustedStart,
    end: adjustedEnd,
    text: source.slice(adjustedStart, adjustedEnd),
    ...extra
  };
}

function markdownImageOnly(text) {
  return /^!\[[^\]]*]\([^)]+\)\s*$/m.test(String(text || "").trim());
}

function stripInlineMarkdown(value) {
  return String(value || "")
    .replace(/!\[([^\]]*)]\([^)]+\)/g, "$1")
    .replace(/\[([^\]]+)]\([^)]+\)/g, "$1")
    .replace(/[`*_~]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function uniqueId(base, counts) {
  const count = (counts.get(base) || 0) + 1;
  counts.set(base, count);
  return count === 1 ? base : `${base}-${count}`;
}

function slugify(value, fallback) {
  const slug = String(value || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 100);
  return slug || fallback;
}
