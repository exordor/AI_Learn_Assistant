// Legacy optional prompt helpers retained for compatibility. They are not used
// by the default Codex/MCP learning flow.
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
    `[${citation.citation_id}] id="${citation.id || citation.sha256 || ""}"; chapter="${citation.chapter_title || citation.chapter_id}"; section="${citation.section_path || citation.section_title || ""}"; chapter_index=${citation.chapter_index}; chunk_index=${citation.chunk_index}`,
    citation.text
  ].join("\n");
}

function evidenceInstruction(quality) {
  if (quality === "strong") {
    return "Evidence instruction: strong. Answer with book-grounded claims and cite every book-derived claim.";
  }
  if (quality === "partial") {
    return "Evidence instruction: partial. Answer only the supported parts, state missing evidence, and put general knowledge under Supplemental.";
  }
  return "Evidence instruction: insufficient. Do not pretend the book answered; provide labeled Supplemental knowledge only if useful.";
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
