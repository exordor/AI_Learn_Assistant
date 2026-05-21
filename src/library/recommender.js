import { createModelConfig, OpenAICompatibleChatClient } from "../learn/model-client.js";
import { buildRuleSummary, rankBooksForPractice } from "./ranking.js";

export async function recommendLibraryBooks({
  query,
  results,
  env = process.env,
  fetchImpl = globalThis.fetch,
  modelClient = null
}) {
  const recommendedOrder = rankBooksForPractice({ query, books: results });
  const ruleSummary = buildRuleSummary({ query, recommendedOrder });
  const warnings = [];
  let aiSummary = "";

  try {
    const client =
      modelClient ||
      new OpenAICompatibleChatClient({
        config: createModelConfig({ env }),
        fetchImpl
      });
    aiSummary = await client.complete(buildRecommendationMessages({ query, results, recommendedOrder }));
  } catch (error) {
    if (/AI_API_KEY/.test(error.message)) {
      warnings.push("AI_API_KEY is required for AI library recommendations; returning rule-based summary only.");
    } else {
      warnings.push(error.message);
    }
  }

  return {
    query,
    results,
    rule_summary: ruleSummary,
    ai_summary: aiSummary,
    recommended_order: recommendedOrder,
    warnings
  };
}

export function buildRecommendationPrompt({ query, results, recommendedOrder }) {
  return [
    "You are recommending a reading order for programming practice.",
    "Use only the provided website search metadata and table-of-contents headings.",
    "Do not assume access to book body text or quote book content.",
    `Query: ${query}`,
    "",
    "Rule order:",
    recommendedOrder.map((item) => `${item.rank}. ${item.title} (${item.reason})`).join("\n"),
    "",
    "Books:",
    JSON.stringify(results.map(toPromptBook), null, 2),
    "",
    "Return a concise summary and a practical reading order from foundational to applied."
  ].join("\n");
}

function buildRecommendationMessages(input) {
  return [
    {
      role: "system",
      content: "You summarize website book search results and recommend a practical programming reading order using metadata only."
    },
    {
      role: "user",
      content: buildRecommendationPrompt(input)
    }
  ];
}

function toPromptBook(book) {
  return {
    title: book.title,
    authors: book.authors,
    publishers: book.publishers,
    issued: book.issued,
    description: book.description,
    topics: book.topics,
    page_count: book.page_count,
    minutes_required: book.minutes_required,
    rating: book.rating,
    reviews: book.reviews,
    popularity: book.popularity,
    web_url: book.absolute_web_url,
    toc_headings: book.toc_headings || []
  };
}
