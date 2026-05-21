import assert from "node:assert/strict";
import test from "node:test";

import { LibraryDiscoveryClient } from "../src/library/client.js";
import { buildRecommendationPrompt, recommendLibraryBooks } from "../src/library/recommender.js";
import { normalizeSearchResult, stripHtml } from "../src/library/results.js";
import { rankBooksForPractice } from "../src/library/ranking.js";

const ORIGIN = "http://127.0.0.1:8081";

test("normalizes website search results into stable book objects", () => {
  const book = normalizeSearchResult(sampleRawBook(), { origin: ORIGIN });

  assert.equal(book.title, "AI Engineering");
  assert.deepEqual(book.authors, ["Chip Huyen"]);
  assert.equal(book.description.includes("<"), false);
  assert.equal(book.topics[0], "Artificial Intelligence (AI)");
  assert.equal(book.absolute_web_url, "http://127.0.0.1:8081/library/view/ai-engineering/9781098166298/");
  assert.equal(book.export_command, 'npm run export:book -- --url "http://127.0.0.1:8081/library/view/ai-engineering/9781098166298/"');
});

test("strips html descriptions without keeping tags", () => {
  assert.equal(stripHtml("<span><p>Hello&nbsp;<em>AI</em></p></span>"), "Hello AI");
});

test("rule ranking prioritizes practical AI programming books over weak matches", () => {
  const books = [
    normalizeSearchResult({ ...sampleRawBook(), title: "Painting Butterflies", description: "Watercolor art", topics_payload: [] }, { origin: ORIGIN }),
    normalizeSearchResult(sampleRawBook(), { origin: ORIGIN })
  ];

  const ranked = rankBooksForPractice({ query: "ai agents", books });

  assert.equal(ranked[0].title, "AI Engineering");
  assert.ok(ranked[0].score > ranked[1].score);
  assert.match(ranked[0].reason, /practice|AI|programming/i);
});

test("TOC enrichment fetches metadata and table of contents only", async () => {
  const calls = [];
  const client = new LibraryDiscoveryClient({
    origin: ORIGIN,
    fetchImpl: async (url) => {
      calls.push(String(url));
      if (String(url).includes("/api/v2/search")) {
        return jsonResponse({ results: [sampleRawBook()] });
      }
      if (String(url).includes("/api/v2/epubs/urn:orm:book:9781098166298/")) {
        return jsonResponse({ table_of_contents: `${ORIGIN}/toc/9781098166298/`, chapters: `${ORIGIN}/chapters/should-not-fetch/` });
      }
      if (String(url).includes("/toc/9781098166298/")) {
        return jsonResponse([{ title: "Foundations", children: [{ title: "Agents" }] }]);
      }
      throw new Error(`Unexpected URL ${url}`);
    }
  });

  const result = await client.searchBooks("ai agents", { limit: 1, withToc: true });

  assert.deepEqual(result.results[0].toc_headings, ["Foundations", "Agents"]);
  assert.equal(calls.some((url) => url.includes("should-not-fetch")), false);
});

test("AI recommendation prompt contains metadata and TOC headings only", () => {
  const book = {
    ...normalizeSearchResult(sampleRawBook(), { origin: ORIGIN }),
    toc_headings: ["Foundations", "Evaluation"]
  };
  const prompt = buildRecommendationPrompt({
    query: "ai agents",
    results: [book],
    recommendedOrder: [{ rank: 1, title: book.title, identifier: book.identifier, reason: "AI practice", score: 12 }]
  });

  assert.match(prompt, /AI Engineering/);
  assert.match(prompt, /Foundations/);
  assert.doesNotMatch(prompt, /chapter body/i);
  assert.doesNotMatch(prompt, /full book/i);
});

test("missing AI_API_KEY returns deterministic rule recommendation with warning", async () => {
  const result = await recommendLibraryBooks({
    query: "ai agents",
    results: [normalizeSearchResult(sampleRawBook(), { origin: ORIGIN })],
    env: {}
  });

  assert.equal(result.ai_summary, "");
  assert.equal(result.recommended_order[0].title, "AI Engineering");
  assert.match(result.warnings[0], /AI_API_KEY/);
});

function sampleRawBook() {
  return {
    archive_id: "9781098166298",
    ourn: "urn:orm:book:9781098166298",
    isbn: "9781098166304",
    title: "AI Engineering",
    authors: ["Chip Huyen"],
    publishers: ["O'Reilly Media, Inc."],
    issued: "2024-12-04T00:00:00Z",
    description: "<span><p>Build AI applications with foundation models, RAG, fine-tuning, and agents.</p></span>",
    topics_payload: [{ name: "Artificial Intelligence (AI)", slug: "artificial-intelligence-ai" }],
    virtual_pages: 828,
    minutes_required: 952.2,
    average_rating: 4595,
    number_of_reviews: 55,
    popularity: 999988021,
    web_url: "/library/view/ai-engineering/9781098166298/",
    cover_url: "/library/cover/9781098166298/"
  };
}

function jsonResponse(value) {
  return {
    ok: true,
    status: 200,
    statusText: "OK",
    async json() {
      return value;
    }
  };
}
