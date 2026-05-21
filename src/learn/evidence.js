import { tokenize } from "./search.js";

const STRONG_COVERAGE = 0.6;
const NON_TRIVIAL_TOP_SCORE = 3;

export function assessEvidence({ query, citations }) {
  const queryTokens = unique(tokenize(query).map(normalizeToken));
  if (queryTokens.length === 0 || !Array.isArray(citations) || citations.length === 0) {
    return makeAssessment("insufficient", queryTokens, []);
  }

  const querySet = new Set(queryTokens);
  const matchedTokens = unique(
    citations.flatMap((citation) => Object.keys(citation.matches || {}).map(normalizeToken))
      .filter((token) => querySet.has(token))
  );
  const coverage = queryTokens.length === 0 ? 0 : matchedTokens.length / queryTokens.length;
  const topScore = citations[0]?.score || 0;

  if (coverage >= STRONG_COVERAGE && topScore >= NON_TRIVIAL_TOP_SCORE) {
    return makeAssessment("strong", queryTokens, matchedTokens, topScore);
  }
  if (matchedTokens.length > 0 || topScore > 0) {
    return makeAssessment("partial", queryTokens, matchedTokens, topScore);
  }
  return makeAssessment("insufficient", queryTokens, matchedTokens, topScore);
}

function makeAssessment(quality, queryTokens, matchedTokens, topScore = 0) {
  return {
    quality,
    coverage: queryTokens.length === 0 ? 0 : matchedTokens.length / queryTokens.length,
    query_tokens: queryTokens,
    matched_tokens: matchedTokens,
    top_score: topScore
  };
}

function unique(values) {
  return [...new Set(values)];
}

function normalizeToken(token) {
  if (token.length > 3 && token.endsWith("ies")) return `${token.slice(0, -3)}y`;
  if (token.length > 3 && token.endsWith("s")) return token.slice(0, -1);
  return token;
}
