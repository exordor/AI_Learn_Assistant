import { buildAskMessages } from "./prompt.js";
import { assessEvidence } from "./evidence.js";
import { searchChunks } from "./search.js";

export async function askLearningQuestion({ bookPackage, question, chatClient, limit = 6 }) {
  const normalizedQuestion = String(question || "").trim();
  if (!normalizedQuestion) {
    throw new Error("question is required");
  }

  const citations = searchChunks(bookPackage.chunks, normalizedQuestion, { limit });
  const evidence = assessEvidence({ query: normalizedQuestion, citations });
  const messages = buildAskMessages({
    book: bookPackage.book,
    question: normalizedQuestion,
    chunks: citations,
    evidence
  });
  const answer = await chatClient.complete(messages);

  return {
    answer,
    citations,
    evidence_quality: evidence,
    supplemental_policy: "book-first",
    model_input: {
      chunk_count: citations.length,
      citation_ids: citations.map((citation) => citation.citation_id)
    }
  };
}
