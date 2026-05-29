const MAX_PREVIEW_CHARS = 320;
const STOP_WORDS = new Set(["do", "does", "did"]);

export function tokenize(value) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .match(/[a-z0-9_]+/g)?.filter((token) => token.length >= 2 && !STOP_WORDS.has(token)) || [];
}

export function searchChunks(chunks, query, { limit = 8 } = {}) {
  const queryTokens = tokenize(query).map(normalizeToken);
  if (queryTokens.length === 0) return [];

  const scored = chunks
    .map((chunk) => scoreChunk(chunk, queryTokens))
    .filter((result) => result.score > 0)
    .sort((a, b) => b.score - a.score || compareNullable(a.chapter_index, b.chapter_index) || compareNullable(a.chunk_index, b.chunk_index))
    .slice(0, limit);

  return scored.map((result, index) => ({
    citation_id: `C${index + 1}`,
    ...result
  }));
}

function scoreChunk(chunk, queryTokens) {
  const text = String(chunk.text || "");
  const retrievalText = String(chunk.retrieval_text || text);
  const searchableText = [retrievalText, chunk.section_title || "", chunk.section_path || ""].join("\n");
  const normalizedTextTokens = tokenize(searchableText).map(normalizeToken);
  const titleTokens = tokenize(chunk.chapter_title || "").map(normalizeToken);
  const textCounts = new Map();
  for (const token of normalizedTextTokens) {
    textCounts.set(token, (textCounts.get(token) || 0) + 1);
  }
  const titleSet = new Set(titleTokens);

  let score = 0;
  const matches = {};
  const textMatches = {};
  const titleMatches = {};
  for (const token of queryTokens) {
    const count = textCounts.get(token) || 0;
    const titleBoost = titleSet.has(token) ? 3 : 0;
    if (count || titleBoost) {
      matches[token] = count + titleBoost;
      if (count) textMatches[token] = count;
      if (titleBoost) titleMatches[token] = titleBoost;
      score += Math.min(count, 6) + titleBoost;
    }
  }

  return {
    score,
    matches,
    text_matches: textMatches,
    title_matches: titleMatches,
    book_id: chunk.book_id || "",
    book_ourn: chunk.book_ourn || "",
    chapter_index: chunk.chapter_index ?? null,
    chapter_id: chunk.chapter_id || "",
    chapter_title: chunk.chapter_title || "",
    chapter_path: chunk.chapter_path || "",
    section_id: chunk.section_id || "",
    section_title: chunk.section_title || "",
    section_path: chunk.section_path || "",
    chunk_index: chunk.chunk_index ?? null,
    id: chunk.id || "",
    kind: chunk.kind || "source_chunk",
    source_url: chunk.source_url || "",
    content_url: chunk.content_url || "",
    sha256: chunk.sha256 || "",
    structural_tags: Array.isArray(chunk.structural_tags) ? chunk.structural_tags : [],
    has_code: chunk.has_code === true,
    has_image: chunk.has_image === true,
    asset_refs: Array.isArray(chunk.asset_refs) ? chunk.asset_refs : [],
    preview: makePreview(text),
    text
  };
}

function normalizeToken(token) {
  if (token.length > 3 && token.endsWith("ies")) return `${token.slice(0, -3)}y`;
  if (token.length > 3 && token.endsWith("s")) return token.slice(0, -1);
  return token;
}

function makePreview(text) {
  const normalized = String(text || "").replace(/\s+/g, " ").trim();
  if (normalized.length <= MAX_PREVIEW_CHARS) return normalized;
  return `${normalized.slice(0, MAX_PREVIEW_CHARS - 1).trimEnd()}…`;
}

function compareNullable(left, right) {
  const a = Number.isInteger(left) ? left : Number.MAX_SAFE_INTEGER;
  const b = Number.isInteger(right) ? right : Number.MAX_SAFE_INTEGER;
  return a - b;
}
