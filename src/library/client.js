import { normalizeSearchResult } from "./results.js";

export const DEFAULT_LIBRARY_ORIGIN = "http://127.0.0.1:8081";

export class LibraryDiscoveryClient {
  constructor({ origin = DEFAULT_LIBRARY_ORIGIN, fetchImpl = globalThis.fetch } = {}) {
    if (!fetchImpl) throw new Error("LibraryDiscoveryClient requires fetch");
    this.origin = origin.replace(/\/+$/g, "");
    this.fetch = fetchImpl;
  }

  async searchBooks(query, { limit = 10, withToc = false } = {}) {
    const url = new URL("/api/v2/search", this.origin);
    url.searchParams.set("q", query);
    const json = await this.getJson(url.href);
    const results = (json.results || [])
      .slice(0, limit)
      .map((book) => normalizeSearchResult(book, { origin: this.origin }));

    if (withToc) {
      for (const book of results) {
        book.toc_headings = await this.getTocHeadings(book);
      }
    }

    return {
      query,
      total: json.total ?? json.count ?? results.length,
      results,
      warnings: []
    };
  }

  async getTocHeadings(book, { maxHeadings = 30 } = {}) {
    if (!book.ourn) return [];
    const metadataUrl = `${this.origin}/api/v2/epubs/${book.ourn}/`;
    const metadata = await this.getJson(metadataUrl);
    if (!metadata.table_of_contents) return [];
    const toc = await this.getJson(metadata.table_of_contents);
    return flattenToc(toc).slice(0, maxHeadings);
  }

  async getJson(url) {
    const response = await this.fetch(url, {
      headers: { accept: "application/json" }
    });
    if (!response.ok) {
      throw new Error(`GET ${url} failed with ${response.status} ${response.statusText}`);
    }
    return response.json();
  }
}

function flattenToc(nodes) {
  const headings = [];
  const visit = (items) => {
    for (const item of Array.isArray(items) ? items : []) {
      const title = String(item.title || item.label || "").trim();
      if (title) headings.push(title);
      if (item.children) visit(item.children);
      if (item.sections) visit(item.sections);
    }
  };
  visit(nodes);
  return headings;
}
