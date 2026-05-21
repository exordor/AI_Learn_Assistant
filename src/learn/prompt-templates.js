export function buildLearningPrompt({ mode, book, query, question, goal, topic, citations, evidence, attemptText }) {
  const context = citations.map(formatCitation).join("\n\n") || "No selected chunks.";
  const label = modeLabel(mode);
  const target = goal || topic || question || query;
  return [
    `You are Claude Code acting as the second learning coach for a multi-agent programming book study session.`,
    "",
    `Mode: ${label}`,
    `Book: ${book.title || book.identifier || "Untitled"} (${book.identifier || "unknown"})`,
    `Learning target: ${target || "Not provided"}`,
    question ? `Question: ${question}` : "",
    topic ? `Topic: ${topic}` : "",
    `Retrieval query: ${query}`,
    `Evidence quality: ${evidence.quality}`,
    `Matched tokens: ${evidence.matched_tokens.join(", ") || "none"}`,
    "",
    evidenceInstruction(evidence.quality),
    "",
    "Book context:",
    context,
    "",
    attemptText ? ["Learner attempt:", attemptText].join("\n") : "",
    "",
    "Rules:",
    "- Use [C#] citations for every book-derived claim.",
    "- Do not claim to have read the full book.",
    "- If no selected chunk supports a claim, put it under Supplemental.",
    "- Preserve citation IDs exactly as provided.",
    "",
    taskBlock(mode)
  ].filter(Boolean).join("\n");
}

function formatCitation(citation) {
  return [
    `[${citation.citation_id}] chapter="${citation.chapter_title || citation.chapter_id}"; chapter_index=${citation.chapter_index}; chunk_index=${citation.chunk_index}`,
    citation.text
  ].join("\n");
}

function evidenceInstruction(quality) {
  if (quality === "strong") {
    return "Evidence instruction: the selected chunks look strong enough for a book-grounded answer, but cite every book-derived claim.";
  }
  if (quality === "partial") {
    return "Evidence instruction: book evidence is partial. Say what is supported, say what is not supported, and put general knowledge under Supplemental.";
  }
  return "Evidence instruction: book evidence is insufficient. Do not present a book-grounded answer beyond the selected chunks; use Supplemental for general knowledge.";
}

function taskBlock(mode) {
  if (mode === "practice") {
    return [
      "Output format:",
      "## Book-grounded explanation",
      "## Practice task",
      "- Learning objective:",
      "- Task prompt:",
      "- Constraints:",
      "- Expected output:",
      "- Acceptance checks:",
      "- Review rubric:",
      "## Supplemental"
    ].join("\n");
  }
  if (mode === "review") {
    return [
      "Output format:",
      "## Book-grounded review",
      "## Attempt feedback",
      "## Review rubric",
      "- Correct use of cited ideas:",
      "- Missing prerequisites:",
      "- Next improvement:",
      "## Supplemental"
    ].join("\n");
  }
  return [
    "Output format:",
    "## Book-grounded explanation",
    "## Misconceptions",
    "## Practice task",
    "- Learning objective:",
    "- Task prompt:",
    "- Constraints:",
    "- Expected output:",
    "- Acceptance checks:",
    "- Review rubric:",
    "## Supplemental"
  ].join("\n");
}

function modeLabel(mode) {
  if (mode === "practice") return "Practice task generation";
  if (mode === "review") return "Learner attempt review";
  return "Learning handoff";
}
