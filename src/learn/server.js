import { createReadStream } from "node:fs";
import { access, readFile } from "node:fs/promises";
import http from "node:http";
import { extname, join, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { askLearningQuestion } from "./engine.js";
import { loadBookPackage } from "./book-package.js";
import { createModelConfig, OpenAICompatibleChatClient } from "./model-client.js";
import { searchChunks } from "./search.js";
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
  ".svg": "image/svg+xml"
};

export async function createLearningServer({ bookDir, chatClient, env = process.env, fetchImpl = globalThis.fetch } = {}) {
  if (!bookDir) throw new Error("bookDir is required");

  const bookPackage = await loadBookPackage(bookDir);

  return http.createServer(async (request, response) => {
    try {
      const url = new URL(request.url, "http://127.0.0.1");

      if (request.method === "GET" && url.pathname === "/api/book") {
        sendJson(response, 200, {
          book: bookPackage.book,
          summary: bookPackage.summary,
          outputs: bookPackage.manifest.outputs || {},
          chapters: bookPackage.chapters.map((chapter) => ({
            index: chapter.index,
            id: chapter.id,
            title: chapter.title,
            path: chapter.path,
            url: chapter.url
          }))
        });
        return;
      }

      if (request.method === "GET" && url.pathname === "/api/chunks") {
        const query = url.searchParams.get("query") || "";
        const limit = parsePositiveInteger(url.searchParams.get("limit"), 8);
        sendJson(response, 200, {
          query,
          results: searchChunks(bookPackage.chunks, query, { limit })
        });
        return;
      }

      if (request.method === "POST" && url.pathname === "/api/ask") {
        const body = await readJsonBody(request);
        const question = body.question;
        const activeChatClient =
          chatClient ||
          new OpenAICompatibleChatClient({
            config: createModelConfig({ env }),
            fetchImpl
          });
        const result = await askLearningQuestion({
          bookPackage,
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

      if (request.method === "GET" && url.pathname.startsWith("/chapters/")) {
        await serveBookFile(response, bookPackage.bookDir, url.pathname);
        return;
      }

      if (request.method === "GET" && url.pathname.startsWith("/assets/")) {
        await serveBookFile(response, bookPackage.bookDir, url.pathname);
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

async function servePublicFile(request, response, pathname) {
  const publicPathname = pathname === "/" ? "/index.html" : pathname;
  const allowed = new Set(["/index.html", "/app.js", "/styles.css"]);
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
