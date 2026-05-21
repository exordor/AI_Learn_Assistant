import { readFile } from "node:fs/promises";
import { join, resolve } from "node:path";

export async function loadBookPackage(bookDir) {
  const resolvedBookDir = resolve(bookDir);
  const manifestPath = join(resolvedBookDir, "manifest.json");
  const chunksPath = join(resolvedBookDir, "chunks.jsonl");

  let manifest;
  let chunksText;
  try {
    manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  } catch (error) {
    throw new Error(`Unable to read manifest.json from ${resolvedBookDir}: ${error.message}`);
  }

  try {
    chunksText = await readFile(chunksPath, "utf8");
  } catch (error) {
    throw new Error(`Unable to read chunks.jsonl from ${resolvedBookDir}: ${error.message}`);
  }

  if (!manifest.book || typeof manifest.book !== "object") {
    throw new Error("manifest.json must include a book object");
  }
  if (!Array.isArray(manifest.chapters)) {
    throw new Error("manifest.json must include chapters");
  }

  const chunks = parseJsonLines(chunksText, "chunks.jsonl").map((chunk, index) => normalizeChunk(chunk, index));
  const chapterById = new Map(manifest.chapters.map((chapter) => [chapter.id, chapter]));
  const enrichedChunks = chunks.map((chunk) => {
    const chapter = chapterById.get(chunk.chapter_id) || {};
    return {
      ...chunk,
      chapter_title: chunk.chapter_title || chapter.title || "",
      chapter_path: chapter.path || ""
    };
  });

  return {
    bookDir: resolvedBookDir,
    manifest,
    book: manifest.book,
    chapters: manifest.chapters,
    assets: Array.isArray(manifest.assets) ? manifest.assets : [],
    chunks: enrichedChunks,
    summary: {
      chapterCount: manifest.chapters.length,
      assetCount: Array.isArray(manifest.assets) ? manifest.assets.length : 0,
      chunkCount: enrichedChunks.length,
      chars: manifest.totals?.chars ?? enrichedChunks.reduce((sum, chunk) => sum + chunk.text.length, 0)
    }
  };
}

function parseJsonLines(text, name) {
  return String(text || "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line, index) => {
      try {
        return JSON.parse(line);
      } catch (error) {
        throw new Error(`${name} line ${index + 1} is not valid JSON: ${error.message}`);
      }
    });
}

function normalizeChunk(chunk, fallbackIndex) {
  if (!chunk || typeof chunk !== "object") {
    throw new Error(`Chunk ${fallbackIndex} must be an object`);
  }
  if (typeof chunk.text !== "string") {
    throw new Error(`Chunk ${fallbackIndex} must include text`);
  }
  return {
    ...chunk,
    chapter_index: Number.isInteger(chunk.chapter_index) ? chunk.chapter_index : null,
    chunk_index: Number.isInteger(chunk.chunk_index) ? chunk.chunk_index : fallbackIndex,
    chapter_id: chunk.chapter_id || "",
    chapter_title: chunk.chapter_title || "",
    text: chunk.text
  };
}
