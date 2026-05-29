export function buildAskMessages({ book, question, chunks, evidence = null }) {
  const context = chunks.map(formatChunkContext).join("\n\n");
  const quality = evidence?.quality || "unknown";
  return [
    {
      role: "system",
      content: [
        "你是一个 AI-Native 编程图书学习助手。",
        "请采用书内优先策略：优先依据提供的图书片段回答。",
        "凡是来自书内片段的论述，必须标注对应引用编号和 chunk ID，例如 [C1]。",
        evidenceInstruction(quality),
        "不要声称已经阅读未提供的整本书内容。不要编造章节或引用。"
      ].join("\n")
    },
    {
      role: "user",
      content: [
        `书籍：${book.title || book.identifier || "Untitled"} (${book.identifier || "unknown"})`,
        `问题：${question}`,
        `证据质量：${quality}`,
        evidence ? `匹配 token：${evidence.matched_tokens.join(", ") || "none"}` : "",
        "",
        "可用书内片段：",
        context || "无匹配片段。"
      ].filter(Boolean).join("\n")
    }
  ];
}

function formatChunkContext(chunk) {
  const chapter = chunk.chapter_title || chunk.chapter_id || "Unknown chapter";
  const section = chunk.section_path || chunk.section_title || "";
  const chunkId = chunk.id || chunk.sha256 || "";
  return [
    `[${chunk.citation_id}] id=${chunkId}; chapter=${chapter}; section=${section}; chapter_index=${chunk.chapter_index}; chunk_index=${chunk.chunk_index}`,
    chunk.text
  ].join("\n");
}

function evidenceInstruction(quality) {
  if (quality === "strong") {
    return "证据质量为 strong：请用书内证据回答，并为所有书内论述添加引用。";
  }
  if (quality === "partial") {
    return "证据质量为 partial：只回答书内片段支持的部分，明确指出缺失的证据；通用知识必须放在“补充说明”。";
  }
  if (quality === "insufficient") {
    return "证据质量为 insufficient：不要假装本书已经回答；如需提供通用知识，只能放在标明“补充说明”的小节。";
  }
  return "如果书内片段不足以完整回答，可以补充通用编程知识，但必须放在“补充说明”小节。";
}
