import { tokenize } from "../learn/search.js";

const PRACTICE_TERMS = new Set([
  "ai",
  "agent",
  "agents",
  "application",
  "applications",
  "engineering",
  "programming",
  "developer",
  "developers",
  "software",
  "python",
  "javascript",
  "rag",
  "model",
  "models",
  "data",
  "api",
  "apis",
  "deploy",
  "evaluation",
  "fine",
  "tuning",
  "langchain"
]);

export function rankBooksForPractice({ query, books }) {
  const queryTokens = new Set(tokenize(query));
  return books
    .map((book) => {
      const haystack = [
        book.title,
        book.description,
        book.authors.join(" "),
        book.publishers.join(" "),
        book.topics.join(" "),
        (book.toc_headings || []).join(" ")
      ].join(" ");
      const tokens = tokenize(haystack);
      const tokenSet = new Set(tokens);
      let score = 0;
      const reasons = [];

      for (const token of queryTokens) {
        if (tokenSet.has(token)) {
          score += 5;
          reasons.push(`matches "${token}"`);
        }
      }
      for (const token of tokens) {
        if (PRACTICE_TERMS.has(token)) score += 1;
      }
      if (/o'reilly|manning|pragmatic|packt|addison/i.test(book.publishers.join(" "))) {
        score += 4;
        reasons.push("practical programming publisher");
      }
      if (book.description && !/no detailed description/i.test(book.description)) score += 2;
      if (book.reviews) score += Math.min(5, Math.log10(book.reviews + 1) * 2);
      if (book.page_count && book.page_count <= 450) score += 1;

      return {
        rank: 0,
        identifier: book.identifier,
        title: book.title,
        score: Math.round(score * 100) / 100,
        reason: reasons.slice(0, 3).join("; ") || "closest metadata match for programming practice"
      };
    })
    .sort((a, b) => b.score - a.score || a.title.localeCompare(b.title))
    .map((item, index) => ({ ...item, rank: index + 1 }));
}

export function buildRuleSummary({ query, recommendedOrder }) {
  if (!recommendedOrder.length) {
    return `No website books matched "${query}".`;
  }
  const top = recommendedOrder.slice(0, 3).map((item) => `${item.rank}. ${item.title}`).join("; ");
  return `Rule-based practical reading order for "${query}": ${top}.`;
}

export function buildSearchSummary({ query, results, total }) {
  if (!results.length) {
    return `No website books matched "${query}".`;
  }
  const count = Number.isFinite(total) ? total : results.length;
  const topTitles = results.slice(0, 3).map((book) => book.title).filter(Boolean).join("; ");
  return `Found ${count} website book matches for "${query}". Top visible matches: ${topTitles}.`;
}
