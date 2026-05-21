export function buildAskMessages({ book, question, chunks }) {
  const context = chunks.map(formatChunkContext).join("\n\n");
  return [
    {
      role: "system",
      content: [
        "你是一个 AI-Native 编程图书学习助手。",
        "请采用书内优先策略：优先依据提供的图书片段回答。",
        "凡是来自书内片段的论述，必须标注对应引用编号，例如 [C1]。",
        "如果书内片段不足以完整回答，可以补充通用编程知识，但必须放在“补充说明”小节。",
        "不要声称已经阅读未提供的整本书内容。不要编造章节或引用。"
      ].join("\n")
    },
    {
      role: "user",
      content: [
        `书籍：${book.title || book.identifier || "Untitled"} (${book.identifier || "unknown"})`,
        `问题：${question}`,
        "",
        "可用书内片段：",
        context || "无匹配片段。"
      ].join("\n")
    }
  ];
}

function formatChunkContext(chunk) {
  const chapter = chunk.chapter_title || chunk.chapter_id || "Unknown chapter";
  return [
    `[${chunk.citation_id}] chapter=${chapter}; chapter_index=${chunk.chapter_index}; chunk_index=${chunk.chunk_index}`,
    chunk.text
  ].join("\n");
}
