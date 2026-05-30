import { createReadStream } from "node:fs";
import { access, readFile } from "node:fs/promises";
import http from "node:http";
import { extname, join, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { exportBook } from "../exporter.js";
import { migrateLegacyExports, resolveDefaultBookDir, resolveExportDir } from "../export-storage.js";
import { askLearningQuestion } from "./engine.js";
import { loadBookPackage } from "./book-package.js";
import { createLearningContextFromPackage } from "./context-tools.js";
import { createModelConfig, OpenAICompatibleChatClient } from "./model-client.js";
import { parseLibraryArgs, runLibraryCommand } from "../library/commands.js";

const PUBLIC_DIR = fileURLToPath(new URL("../../public/learn/", import.meta.url));
const MAX_BODY_BYTES = 1024 * 1024;

const CONTENT_TYPES = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon"
};

export async function createLearningServer({
  bookDir,
  exportDir,
  legacyExportDir = "exports",
  studiesDir = "studies",
  enableLegacyAsk = false,
  chatClient,
  env = process.env,
  fetchImpl = globalThis.fetch,
  exportBookImpl = exportBook
} = {}) {
  const resolvedExportDir = resolveExportDir({ cliExportDir: exportDir, env });
  const migration = await migrateLegacyExports({
    legacyDir: legacyExportDir,
    exportDir: resolvedExportDir
  });
  const initialBookDir = bookDir || resolveDefaultBookDir(resolvedExportDir);

  let activeBookPackage = await loadBookPackage(initialBookDir);
  const learningContext = createLearningContextFromPackage({
    bookPackage: activeBookPackage,
    exportDir: resolvedExportDir,
    migration,
    studiesDir
  });
  let exportInProgress = false;
  const legacyAskEnabled = enableLegacyAsk || Boolean(chatClient) || truthy(env.AI_LEARN_ENABLE_LEGACY_ASK);

  return http.createServer(async (request, response) => {
    try {
      const url = new URL(request.url, "http://127.0.0.1");

      if (request.method === "GET" && url.pathname === "/api/book") {
        sendJson(response, 200, learningContext.bookInfo());
        return;
      }

      if (request.method === "GET" && url.pathname === "/api/chunks") {
        const query = url.searchParams.get("query") || "";
        const limit = parsePositiveInteger(url.searchParams.get("limit"), 8);
        sendJson(response, 200, learningContext.searchChunks({ query, limit }));
        return;
      }

      if (request.method === "GET" && url.pathname === "/api/chunk") {
        sendJson(response, 200, learningContext.getChunk({
          chunk_id: url.searchParams.get("chunk_id") || url.searchParams.get("id") || "",
          chapter_id: url.searchParams.get("chapter_id") || "",
          chapter_index: parseOptionalInteger(url.searchParams.get("chapter_index")),
          chunk_index: parseOptionalInteger(url.searchParams.get("chunk_index"))
        }));
        return;
      }

      if (request.method === "GET" && url.pathname === "/api/chapter") {
        sendJson(response, 200, await learningContext.getChapter({
          chapter_id: url.searchParams.get("chapter_id") || url.searchParams.get("id") || "",
          chapter_index: parseOptionalInteger(url.searchParams.get("chapter_index") || url.searchParams.get("index")),
          path: url.searchParams.get("path") || ""
        }));
        return;
      }

      if (request.method === "POST" && url.pathname === "/api/evidence") {
        const body = await readJsonBody(request);
        sendJson(response, 200, learningContext.assessEvidence(body));
        return;
      }

      if (request.method === "GET" && url.pathname === "/api/sessions") {
        sendJson(response, 200, await learningContext.listSessions());
        return;
      }

      if (request.method === "POST" && url.pathname === "/api/sessions") {
        const body = await readJsonBody(request);
        sendJson(response, 200, await learningContext.createStudySession(body));
        return;
      }

      if (request.method === "POST" && url.pathname === "/api/labs") {
        const body = await readJsonBody(request);
        sendJson(response, 200, await learningContext.createLabWorkspace(body));
        return;
      }

      if (request.method === "POST" && url.pathname === "/api/notes") {
        const body = await readJsonBody(request);
        sendJson(response, 200, await learningContext.recordLearningNote(body));
        return;
      }

      if (request.method === "POST" && url.pathname === "/api/ask") {
        if (!legacyAskEnabled) {
          throw withStatus(new Error("Legacy /api/ask is disabled. Use /api/chunks, /api/evidence, or the MCP tools and let Codex answer from retrieved evidence."), 410);
        }
        const body = await readJsonBody(request);
        const question = body.question;
        const activeChatClient =
          chatClient ||
          new OpenAICompatibleChatClient({
            config: createModelConfig({ env }),
            fetchImpl
          });
        const result = await askLearningQuestion({
          bookPackage: activeBookPackage,
          question,
          chatClient: activeChatClient,
          limit: parsePositiveInteger(body.limit, 6)
        });
        sendJson(response, 200, result);
        return;
      }

      if (request.method === "GET" && url.pathname === "/api/library/search") {
        const query = url.searchParams.get("query") || "";
        const limit = url.searchParams.get("limit") || "10";
        const withToc = truthy(url.searchParams.get("with_toc"));
        const result = await runLibraryCommand(
          parseLibraryArgs(["search", "--query", query, "--limit", limit, ...(withToc ? ["--with-toc"] : [])]),
          { fetchImpl, env }
        );
        sendJson(response, 200, result);
        return;
      }

      if (request.method === "POST" && url.pathname === "/api/library/recommend") {
        const body = await readJsonBody(request);
        const args = [
          "recommend",
          "--query",
          body.query || "",
          "--limit",
          String(body.limit || 10),
          ...(body.with_toc ? ["--with-toc"] : [])
        ];
        const result = await runLibraryCommand(parseLibraryArgs(args), { fetchImpl, env });
        sendJson(response, 200, result);
        return;
      }

      if (request.method === "POST" && url.pathname === "/api/library/export") {
        if (exportInProgress) {
          throw withStatus(new Error("A library export is already running."), 409);
        }
        const body = await readJsonBody(request);
        const bookUrl = validateExportUrl(body.url);

        exportInProgress = true;
        try {
          const exportResult = await exportBookImpl({
            bookUrl,
            outDir: resolvedExportDir,
            chunkMaxChars: 3500,
            resume: true
          });
          activeBookPackage = await loadBookPackage(exportResult.exportDir);
          learningContext.setBookPackage(activeBookPackage);
          sendJson(response, 200, {
            exportDir: exportResult.exportDir,
            manifestPath: exportResult.manifestPath,
            chapterCount: exportResult.chapterCount,
            chunkCount: exportResult.chunkCount,
            loadedBook: activeBookPackage.book,
            summary: activeBookPackage.summary,
            storage: learningContext.bookInfo().storage
          });
        } finally {
          exportInProgress = false;
        }
        return;
      }

      if (request.method === "GET" && url.pathname.startsWith("/chapters/")) {
        await serveBookFile(response, activeBookPackage.bookDir, url.pathname);
        return;
      }

      if (request.method === "GET" && url.pathname.startsWith("/assets/")) {
        await serveBookFile(response, activeBookPackage.bookDir, url.pathname);
        return;
      }

      if (request.method === "GET" || request.method === "HEAD") {
        const served = await servePublicFile(request, response, url.pathname);
        if (served) return;
      }

      sendJson(response, 404, { error: "Not found" });
    } catch (error) {
      sendJson(response, error.statusCode || 500, {
        error: error.message || "Unexpected learning server error"
      });
    }
  });
}

function validateExportUrl(value) {
  const bookUrl = String(value || "").trim();
  if (!bookUrl) {
    throw withStatus(new Error("url is required for one-click export."), 400);
  }
  try {
    return new URL(bookUrl).href;
  } catch {
    throw withStatus(new Error("url must be an absolute URL."), 400);
  }
}

function withStatus(error, statusCode) {
  error.statusCode = statusCode;
  return error;
}

function sendJson(response, statusCode, value) {
  response.writeHead(statusCode, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store"
  });
  response.end(JSON.stringify(value));
}

async function readJsonBody(request) {
  const chunks = [];
  let size = 0;

  for await (const chunk of request) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) {
      const error = new Error("Request body is too large");
      error.statusCode = 413;
      throw error;
    }
    chunks.push(chunk);
  }

  const text = Buffer.concat(chunks).toString("utf8").trim();
  if (!text) return {};

  try {
    return JSON.parse(text);
  } catch (error) {
    const parseError = new Error(`Request body must be JSON: ${error.message}`);
    parseError.statusCode = 400;
    throw parseError;
  }
}

function parsePositiveInteger(value, fallback) {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return parsed;
}

function parseOptionalInteger(value) {
  if (value === null || value === undefined || value === "") return undefined;
  const parsed = Number.parseInt(value, 10);
  return Number.isInteger(parsed) ? parsed : undefined;
}

async function servePublicFile(request, response, pathname) {
  const publicPathname = pathname === "/" ? "/index.html" : pathname;
  const allowed = new Set(["/index.html", "/app.js", "/styles.css", "/favicon.ico"]);
  if (!allowed.has(publicPathname)) return false;

  const filePath = join(PUBLIC_DIR, publicPathname.slice(1));
  await access(filePath);

  response.writeHead(200, {
    "content-type": getContentType(filePath),
    "cache-control": "no-store"
  });
  if (request.method === "HEAD") {
    response.end();
    return true;
  }
  createReadStream(filePath).pipe(response);
  return true;
}

async function serveBookFile(response, bookDir, pathname) {
  const filePath = resolveInside(bookDir, pathname.slice(1));
  const body = await readFile(filePath);
  response.writeHead(200, {
    "content-type": getContentType(filePath),
    "cache-control": "no-store"
  });
  response.end(body);
}

function resolveInside(rootDir, relativePath) {
  const root = resolve(rootDir);
  const cleaned = normalize(relativePath).replace(/^(\.\.(\/|\\|$))+/, "");
  const filePath = resolve(root, cleaned);
  if (filePath !== root && !filePath.startsWith(`${root}/`)) {
    const error = new Error("File path is outside the book package");
    error.statusCode = 400;
    throw error;
  }
  return filePath;
}

function getContentType(filePath) {
  return CONTENT_TYPES[extname(filePath).toLowerCase()] || "application/octet-stream";
}

function truthy(value) {
  return value === "1" || value === "true" || value === "yes";
}
