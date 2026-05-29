import { sha256 } from "./hash.js";
import { parseMarkdownSections } from "./sectioner.js";

const SCHEMA_VERSION = 2;
const STRUCTURAL_TAG_ORDER = [
  "heading",
  "paragraph",
  "list",
  "table",
  "code",
  "blockquote",
  "callout",
  "image"
];

export function createRichChunks(text, { maxChars = 3500, source = {} } = {}) {
  if (!Number.isInteger(maxChars) || maxChars < 1) {
    throw new Error("maxChars must be a positive integer");
  }

  const normalized = String(text || "").replace(/\r\n/g, "\n").replace(/\r/g, "\n").trim();
  if (!normalized) return [];

  const sections = parseMarkdownSections(normalized, { defaultTitle: source.chapterTitle || "" });
  const chunks = [];

  for (const section of sections) {
    const units = splitOversizedUnits(groupImageCaptions(section.blocks), maxChars);
    let current = [];

    const pushCurrent = () => {
      if (!current.length) return;
      chunks.push(buildChunk({
        units: current,
        chunkIndex: chunks.length,
        source,
        section
      }));
      current = [];
    };

    for (const unit of units) {
      if (!current.length) {
        current = [unit];
        continue;
      }

      const nextText = joinUnitText([...current, unit]);
      if (nextText.length <= maxChars) {
        current.push(unit);
      } else {
        pushCurrent();
        current = [unit];
      }
    }

    pushCurrent();
  }

  return chunks;
}

function groupImageCaptions(blocks) {
  const units = [];
  for (let index = 0; index < blocks.length; index += 1) {
    const block = blocks[index];
    const next = blocks[index + 1];
    if (containsMarkdownImage(block.text) && next && next.type === "paragraph" && looksLikeCaption(next.text)) {
      units.push(makeUnit([block, next]));
      index += 1;
      continue;
    }
    units.push(makeUnit([block]));
  }
  return units;
}

function splitOversizedUnits(units, maxChars) {
  return units.flatMap((unit) => {
    if (unit.text.length <= maxChars) return [unit];
    if (!isFallbackSplittable(unit)) return [unit];
    return splitUnitByCharacters(unit, maxChars);
  });
}

function splitUnitByCharacters(unit, maxChars) {
  const text = unit.text;
  const result = [];
  let offset = 0;

  while (offset < text.length) {
    let end = Math.min(offset + maxChars, text.length);
    if (end < text.length) {
      const preferred = findFallbackBoundary(text, offset, end);
      if (preferred > offset) end = preferred;
    }

    const raw = text.slice(offset, end);
    const leading = raw.match(/^\s*/)?.[0].length || 0;
    const trailing = raw.match(/\s*$/)?.[0].length || 0;
    const cleanStart = offset + leading;
    const cleanEnd = Math.max(cleanStart, end - trailing);
    if (cleanEnd > cleanStart) {
      const block = {
        type: unit.blocks[0]?.type || "paragraph",
        start: unit.start + cleanStart,
        end: unit.start + cleanEnd,
        text: text.slice(cleanStart, cleanEnd)
      };
      result.push(makeUnit([block]));
    }
    offset = end;
  }

  return result;
}

function findFallbackBoundary(text, start, hardEnd) {
  const min = start + Math.max(1, Math.floor((hardEnd - start) * 0.55));
  const window = text.slice(start, hardEnd);
  const candidates = ["\n\n", "\n", ". ", "; ", ", ", " "];
  for (const candidate of candidates) {
    const relative = window.lastIndexOf(candidate);
    if (relative > 0 && start + relative >= min) {
      return start + relative + candidate.length;
    }
  }
  return hardEnd;
}

function isFallbackSplittable(unit) {
  const atomicTypes = new Set(["code", "table"]);
  return unit.blocks.every((block) => !atomicTypes.has(block.type));
}

function makeUnit(blocks) {
  return {
    blocks,
    start: blocks[0].start,
    end: blocks[blocks.length - 1].end,
    text: blocks.map((block) => block.text).join("\n\n")
  };
}

function buildChunk({ units, chunkIndex, source, section }) {
  const text = joinUnitText(units).trim();
  const structuralTags = collectStructuralTags(units);
  const textHash = sha256(text);
  const chapterTitle = source.chapterTitle || "";
  const sectionPath = section.section_path || section.title || chapterTitle || "";

  return {
    schema_version: SCHEMA_VERSION,
    id: stableChunkId({ source, section, chunkIndex, textHash }),
    kind: "source_chunk",
    book_id: source.bookId || "",
    book_ourn: source.bookOurn || "",
    chapter_index: source.chapterIndex ?? null,
    chapter_id: source.chapterId || "",
    chapter_title: chapterTitle,
    chapter_path: source.chapterPath || "",
    section_id: section.id || "",
    section_title: section.title || "",
    section_path: sectionPath,
    heading_level: section.heading_level ?? 0,
    chunk_index: chunkIndex,
    source_url: source.sourceUrl || "",
    content_url: source.contentUrl || "",
    char_start: Math.min(...units.map((unit) => unit.start)),
    char_end: Math.max(...units.map((unit) => unit.end)),
    sha256: textHash,
    text,
    retrieval_text: buildRetrievalText({
      bookTitle: source.bookTitle || source.bookId || "",
      chapterTitle,
      sectionPath,
      text
    }),
    structural_tags: structuralTags,
    has_code: structuralTags.includes("code"),
    has_image: structuralTags.includes("image"),
    asset_refs: extractAssetRefs(text)
  };
}

function joinUnitText(units) {
  return units.map((unit) => unit.text).join("\n\n");
}

function buildRetrievalText({ bookTitle, chapterTitle, sectionPath, text }) {
  return [
    `Book: ${bookTitle}`,
    `Chapter: ${chapterTitle}`,
    `Section: ${sectionPath}`,
    text
  ].join("\n");
}

function collectStructuralTags(units) {
  const found = new Set();
  for (const unit of units) {
    for (const block of unit.blocks) {
      found.add(block.type === "image" ? "image" : block.type);
      if (containsMarkdownImage(block.text)) found.add("image");
      if (isCallout(block.text)) found.add("callout");
      if (/```|~~~/.test(block.text)) found.add("code");
    }
  }
  return STRUCTURAL_TAG_ORDER.filter((tag) => found.has(tag));
}

function containsMarkdownImage(text) {
  return /!\[[^\]]*]\([^)]+\)/.test(String(text || ""));
}

function looksLikeCaption(text) {
  const value = String(text || "").trim();
  return (
    /^_?Figure\b/i.test(value) ||
    /^_?Fig\./i.test(value) ||
    /^_?Table\b/i.test(value) ||
    /^_?Source:/i.test(value) ||
    /^_?Caption:/i.test(value) ||
    /^_[^_]{1,240}_$/.test(value)
  );
}

function isCallout(text) {
  return /^\s{0,3}>\s*\[!(?:NOTE|TIP|WARNING|IMPORTANT|CAUTION|ASIDE)]/im.test(String(text || ""));
}

function extractAssetRefs(text) {
  const refs = new Set();
  for (const match of String(text || "").matchAll(/!\[[^\]]*]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)) {
    const ref = normalizeAssetRef(match[1]);
    if (ref) refs.add(ref);
  }
  return [...refs].sort();
}

function normalizeAssetRef(value) {
  const raw = String(value || "").trim();
  if (!raw) return "";
  if (/^(?:https?:|data:)/i.test(raw)) return raw;
  const normalized = raw.replace(/^(\.\.\/)+/, "").replace(/^\.\//, "");
  return normalized.startsWith("assets/") ? normalized : raw;
}

function stableChunkId({ source, section, chunkIndex, textHash }) {
  return [
    "chunk",
    slugify(source.bookId || source.bookOurn || "book", "book"),
    slugify(source.chapterId || `chapter-${source.chapterIndex ?? 0}`, "chapter"),
    slugify(section.id || "section", "section"),
    String(chunkIndex).padStart(4, "0"),
    textHash.slice(0, 12)
  ].join(":");
}

function slugify(value, fallback) {
  const slug = String(value || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  return slug || fallback;
}
