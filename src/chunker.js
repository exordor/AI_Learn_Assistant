import { sha256 } from "./hash.js";

export function createChunks(text, { maxChars = 3500, source = {} } = {}) {
  if (!Number.isInteger(maxChars) || maxChars < 1) {
    throw new Error("maxChars must be a positive integer");
  }

  const normalized = String(text || "").replace(/\r\n/g, "\n").trim();
  if (!normalized) return [];

  const chunks = [];
  const blocks = normalized.split(/\n{2,}/).map((block) => block.trim()).filter(Boolean);
  let current = "";
  let currentStart = 0;
  let cursor = 0;

  const pushCurrent = () => {
    const body = current.trim();
    if (!body) return;
    chunks.push(buildChunk(body, chunks.length, currentStart, currentStart + body.length, source));
    current = "";
  };

  for (const block of blocks) {
    if (block.length > maxChars) {
      pushCurrent();
      for (let offset = 0; offset < block.length; offset += maxChars) {
        const slice = block.slice(offset, offset + maxChars).trim();
        if (slice) {
          chunks.push(buildChunk(slice, chunks.length, cursor + offset, cursor + offset + slice.length, source));
        }
      }
      cursor += block.length + 2;
      currentStart = cursor;
      continue;
    }

    const next = current ? `${current}\n\n${block}` : block;
    if (next.length > maxChars && current) {
      pushCurrent();
      current = block;
      currentStart = cursor;
    } else {
      if (!current) currentStart = cursor;
      current = next;
    }
    cursor += block.length + 2;
  }

  pushCurrent();
  return chunks;
}

function buildChunk(text, chunkIndex, charStart, charEnd, source) {
  return {
    schema_version: 1,
    book_id: source.bookId || "",
    book_ourn: source.bookOurn || "",
    chapter_index: source.chapterIndex ?? null,
    chapter_id: source.chapterId || "",
    chapter_title: source.chapterTitle || "",
    source_url: source.sourceUrl || "",
    content_url: source.contentUrl || "",
    chunk_index: chunkIndex,
    char_start: charStart,
    char_end: charEnd,
    sha256: sha256(text),
    text
  };
}
