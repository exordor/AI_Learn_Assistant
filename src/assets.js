import { mkdir, writeFile } from "node:fs/promises";
import { dirname, extname, join, posix } from "node:path";

import { sha256 } from "./hash.js";

export function extractImageSources(html, baseUrl) {
  const sources = new Set();
  for (const match of String(html || "").matchAll(/<img\b([^>]*)>/gi)) {
    const attrs = match[1] || "";
    const src = getAttribute(attrs, "src");
    if (src) sources.add(resolveAssetUrl(src, baseUrl));

    const srcset = getAttribute(attrs, "srcset");
    for (const srcsetUrl of parseSrcset(srcset)) {
      sources.add(resolveAssetUrl(srcsetUrl, baseUrl));
    }
  }
  return [...sources].filter(Boolean);
}

export class AssetRegistry {
  constructor({ exportDir, client, assets = [] }) {
    this.exportDir = exportDir;
    this.client = client;
    this.records = new Map();
    this.usedNames = new Set();
    for (const asset of assets) {
      if (!asset?.source_url || !asset?.path) continue;
      this.records.set(asset.source_url, asset);
      this.usedNames.add(posix.basename(asset.path));
    }
  }

  async ensure(sourceUrl) {
    if (this.records.has(sourceUrl)) return this.records.get(sourceUrl);

    const assetPath = this.createAssetPath(sourceUrl);
    const absolutePath = join(this.exportDir, assetPath);
    const response = await this.client.getBytes(sourceUrl);
    const bytes = Buffer.from(response.bytes);

    await mkdir(dirname(absolutePath), { recursive: true });
    await writeFile(absolutePath, bytes);

    const record = {
      source_url: sourceUrl,
      path: assetPath,
      content_type: response.contentType || "",
      byte_count: bytes.byteLength,
      sha256: sha256(bytes)
    };
    this.records.set(sourceUrl, record);
    return record;
  }

  get(sourceUrl) {
    return this.records.get(sourceUrl) || null;
  }

  list() {
    return [...this.records.values()].sort((a, b) => a.path.localeCompare(b.path));
  }

  createAssetPath(sourceUrl) {
    const parsed = new URL(sourceUrl);
    const sourceName = decodeURIComponent(posix.basename(parsed.pathname)) || "asset";
    const extension = extname(sourceName);
    const stem = slugify(extension ? sourceName.slice(0, -extension.length) : sourceName, "asset");
    const normalizedExtension = normalizeExtension(extension);
    const hashPrefix = sha256(sourceUrl).slice(0, 10);

    let candidate = `${stem}${normalizedExtension}`;
    if (this.usedNames.has(candidate)) {
      candidate = `${stem}-${hashPrefix}${normalizedExtension}`;
    }
    while (this.usedNames.has(candidate)) {
      candidate = `${stem}-${sha256(`${sourceUrl}:${this.usedNames.size}`).slice(0, 10)}${normalizedExtension}`;
    }

    this.usedNames.add(candidate);
    return `assets/${candidate}`;
  }
}

function parseSrcset(value) {
  return String(value || "")
    .split(",")
    .map((part) => part.trim().split(/\s+/)[0])
    .filter(Boolean);
}

function getAttribute(attrs, name) {
  const pattern = new RegExp(`${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'>]+))`, "i");
  const match = String(attrs || "").match(pattern);
  return match ? decodeEntities(match[1] ?? match[2] ?? match[3] ?? "") : "";
}

function resolveAssetUrl(src, baseUrl) {
  try {
    return new URL(src, baseUrl).href;
  } catch {
    return "";
  }
}

function normalizeExtension(extension) {
  const value = String(extension || "").toLowerCase().replace(/[^.a-z0-9]/g, "");
  return value || ".bin";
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

function decodeEntities(value) {
  return String(value || "").replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (_match, entity) => {
    if (entity.startsWith("#x")) return String.fromCodePoint(Number.parseInt(entity.slice(2), 16));
    if (entity.startsWith("#")) return String.fromCodePoint(Number.parseInt(entity.slice(1), 10));
    return { amp: "&", apos: "'", gt: ">", lt: "<", nbsp: " ", quot: "\"" }[entity.toLowerCase()] ?? `&${entity};`;
  });
}
