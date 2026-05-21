export class BookApiClient {
  constructor({ origin, fetchImpl = globalThis.fetch } = {}) {
    if (!origin) throw new Error("BookApiClient requires an origin");
    if (!fetchImpl) throw new Error("BookApiClient requires a fetch implementation");
    this.origin = origin;
    this.fetch = fetchImpl;
  }

  async getBookMetadata(target) {
    return this.getJson(target.metadataUrl);
  }

  async getTableOfContents(bookMetadata) {
    if (!bookMetadata.table_of_contents) return [];
    return this.getJson(bookMetadata.table_of_contents);
  }

  async getChapters(bookMetadata) {
    if (!bookMetadata.chapters) return [];
    return this.getPaginated(bookMetadata.chapters);
  }

  async getText(url) {
    const response = await this.fetch(this.resolve(url), {
      headers: { accept: "text/html, text/plain;q=0.9, */*;q=0.1" }
    });
    if (!response.ok) {
      throw new Error(`GET ${this.redact(url)} failed with ${response.status} ${response.statusText}`);
    }
    return response.text();
  }

  async getBytes(url) {
    const response = await this.fetch(this.resolve(url), {
      headers: { accept: "image/*, application/octet-stream;q=0.9, */*;q=0.1" }
    });
    if (!response.ok) {
      throw new Error(`GET ${this.redact(url)} failed with ${response.status} ${response.statusText}`);
    }
    return {
      bytes: Buffer.from(await response.arrayBuffer()),
      contentType: response.headers.get("content-type") || ""
    };
  }

  async getJson(url) {
    const response = await this.fetch(this.resolve(url), {
      headers: { accept: "application/json" }
    });
    if (!response.ok) {
      throw new Error(`GET ${this.redact(url)} failed with ${response.status} ${response.statusText}`);
    }
    return response.json();
  }

  async getPaginated(url) {
    const results = [];
    let next = url;
    let pages = 0;

    while (next) {
      pages += 1;
      if (pages > 200) {
        throw new Error(`Pagination exceeded 200 pages for ${this.redact(url)}`);
      }

      const page = await this.getJson(next);
      if (Array.isArray(page)) {
        results.push(...page);
        break;
      }
      if (!Array.isArray(page.results)) {
        throw new Error(`Expected paginated results from ${this.redact(next)}`);
      }

      results.push(...page.results);
      next = page.next;
    }

    return results;
  }

  resolve(url) {
    return new URL(url, this.origin).href;
  }

  redact(url) {
    const parsed = new URL(url, this.origin);
    for (const key of [...parsed.searchParams.keys()]) {
      if (/token|auth|key|secret|session|cookie|jwt|credential|password/i.test(key)) {
        parsed.searchParams.set(key, "redacted");
      }
    }
    return parsed.href;
  }
}
