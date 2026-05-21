import assert from "node:assert/strict";
import test from "node:test";

import { formatLibraryResult, parseLibraryArgs, runLibraryCommand } from "../src/library/commands.js";

const ORIGIN = "http://127.0.0.1:8081";

test("library search --json returns normalized results", async () => {
  const result = await runLibraryCommand(
    parseLibraryArgs(["search", "--query", "ai agents", "--limit", "1", "--json"]),
    { fetchImpl: mockFetch }
  );

  assert.equal(result.query, "ai agents");
  assert.equal(result.results.length, 1);
  assert.equal(result.results[0].title, "AI Engineering");
  assert.match(result.results[0].export_command, /export:book/);
  assert.match(result.rule_summary, /Found 1 website book matches/);
  assert.doesNotThrow(() => JSON.parse(formatLibraryResult(result, { json: true })));
});

test("library recommend --json returns recommended order without a model key", async () => {
  const result = await runLibraryCommand(
    parseLibraryArgs(["recommend", "--query", "ai agents", "--limit", "1", "--with-toc", "--json"]),
    { fetchImpl: mockFetch, env: {} }
  );

  assert.equal(result.recommended_order.length, 1);
  assert.equal(result.recommended_order[0].title, "AI Engineering");
  assert.equal(result.results[0].toc_headings[0], "Foundations");
  assert.match(result.warnings[0], /AI_API_KEY/);
});

async function mockFetch(url) {
  const value = String(url);
  if (value.includes("/api/v2/search")) {
    return jsonResponse({
      results: [
        {
          archive_id: "9781098166298",
          ourn: "urn:orm:book:9781098166298",
          isbn: "9781098166304",
          title: "AI Engineering",
          authors: ["Chip Huyen"],
          publishers: ["O'Reilly Media, Inc."],
          issued: "2024-12-04T00:00:00Z",
          description: "<p>Build AI applications with RAG and agents.</p>",
          topics_payload: [{ name: "Artificial Intelligence (AI)" }],
          virtual_pages: 828,
          minutes_required: 952.2,
          average_rating: 4595,
          number_of_reviews: 55,
          popularity: 999988021,
          web_url: "/library/view/ai-engineering/9781098166298/",
          cover_url: "/library/cover/9781098166298/"
        }
      ]
    });
  }
  if (value.includes("/api/v2/epubs/urn:orm:book:9781098166298/")) {
    return jsonResponse({ table_of_contents: `${ORIGIN}/toc/ai-engineering/` });
  }
  if (value.includes("/toc/ai-engineering/")) {
    return jsonResponse([{ title: "Foundations" }, { title: "Agents" }]);
  }
  throw new Error(`Unexpected URL ${url}`);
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
