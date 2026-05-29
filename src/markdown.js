const ENTITY_MAP = {
  amp: "&",
  apos: "'",
  gt: ">",
  lt: "<",
  nbsp: " ",
  quot: "\""
};

export function htmlToMarkdown(html, { baseUrl = "", mapImageSrc = null } = {}) {
  let content = String(html || "");
  content = content.replace(/\r\n/g, "\n");
  content = content.replace(/<!doctype[^>]*>/gi, "");
  content = content.replace(/<!--[\s\S]*?-->/g, "");
  content = content.replace(/<script\b[\s\S]*?<\/script>/gi, "");
  content = content.replace(/<style\b[\s\S]*?<\/style>/gi, "");
  content = content.replace(/<noscript\b[\s\S]*?<\/noscript>/gi, "");

  const bodyMatch = content.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i);
  if (bodyMatch) content = bodyMatch[1];

  content = content.replace(/<pre\b([^>]*)>([\s\S]*?)<\/pre>/gi, (_match, attrs, inner) => {
    const language = detectCodeLanguage(attrs, inner);
    const code = decodeEntities(stripTags(inner)).replace(/^\n+|\n+$/g, "");
    return `\n\n\`\`\`${language}\n${code}\n\`\`\`\n\n`;
  });

  content = content.replace(/<figure\b[^>]*>([\s\S]*?)<\/figure>/gi, (_match, inner) => {
    return renderFigureMarkdown(inner, baseUrl, mapImageSrc);
  });

  content = content.replace(/<table\b[^>]*>([\s\S]*?)<\/table>/gi, (_match, inner) => {
    return renderTableMarkdown(inner, baseUrl, mapImageSrc);
  });

  content = content.replace(/<(aside|div|section)\b([^>]*)>([\s\S]*?)<\/\1>/gi, (match, tag, attrs, inner) => {
    const kind = calloutKind(tag, attrs);
    if (!kind) return match;
    const body = htmlToMarkdown(inner, { baseUrl, mapImageSrc });
    return `\n\n${toBlockquote(`[!${kind}]`, body)}\n\n`;
  });

  content = content.replace(/<math\b[^>]*>([\s\S]*?)<\/math>/gi, (_match, inner) => {
    return inlineText(inner);
  });

  content = content.replace(/<span\b([^>]*)>([\s\S]*?)<\/span>/gi, (match, attrs, inner) => {
    if (!/\b(?:math|equation|formula)\b/i.test(getAttribute(attrs, "class"))) return match;
    return inlineMarkdown(inner, baseUrl, mapImageSrc);
  });

  content = content.replace(/<img\b([^>]*)>/gi, (_match, attrs) => {
    const src = getAttribute(attrs, "src");
    if (!src) return "";
    const alt = inlineText(getAttribute(attrs, "alt") || "");
    return `\n\n![${alt}](${resolveImageSrc(src, baseUrl, mapImageSrc)})\n\n`;
  });

  content = content.replace(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi, (_match, attrs, inner) => {
    const href = getAttribute(attrs, "href");
    const label = inlineMarkdown(inner, baseUrl, mapImageSrc);
    if (!href) return label;
    return `[${label}](${resolveHref(href, baseUrl)})`;
  });

  content = content.replace(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi, (_match, level, inner) => {
    return `\n\n${"#".repeat(Number(level))} ${inlineMarkdown(inner, baseUrl, mapImageSrc)}\n\n`;
  });

  content = content.replace(/<(strong|b)\b[^>]*>([\s\S]*?)<\/\1>/gi, (_match, _tag, inner) => {
    return `**${inlineMarkdown(inner, baseUrl, mapImageSrc)}**`;
  });
  content = content.replace(/<(em|i)\b[^>]*>([\s\S]*?)<\/\1>/gi, (_match, _tag, inner) => {
    return `_${inlineMarkdown(inner, baseUrl, mapImageSrc)}_`;
  });
  content = content.replace(/<code\b[^>]*>([\s\S]*?)<\/code>/gi, (_match, inner) => {
    return `\`${decodeEntities(stripTags(inner)).trim()}\``;
  });
  content = content.replace(/<br\s*\/?>/gi, "\n");

  content = content.replace(/<ol\b[^>]*>([\s\S]*?)<\/ol>/gi, (_match, inner) => {
    let itemIndex = 0;
    const list = inner.replace(/<li\b[^>]*>([\s\S]*?)<\/li>/gi, (_liMatch, liInner) => {
      itemIndex += 1;
      return `\n${itemIndex}. ${inlineMarkdown(liInner, baseUrl, mapImageSrc).replace(/\s*\n+\s*/g, " ").trim()}`;
    });
    return `\n\n${list}\n\n`;
  });
  content = content.replace(/<li\b[^>]*>([\s\S]*?)<\/li>/gi, (_match, inner) => {
    return `\n- ${inlineMarkdown(inner, baseUrl, mapImageSrc).replace(/\s*\n+\s*/g, " ").trim()}`;
  });
  content = content.replace(/<\/?ul\b[^>]*>/gi, "\n\n");
  content = content.replace(/<blockquote\b[^>]*>([\s\S]*?)<\/blockquote>/gi, (_match, inner) => {
    const quote = inlineMarkdown(inner, baseUrl, mapImageSrc)
      .split("\n")
      .map((line) => `> ${line.trim()}`)
      .join("\n");
    return `\n\n${quote}\n\n`;
  });
  content = content.replace(/<p\b[^>]*>([\s\S]*?)<\/p>/gi, (_match, inner) => {
    return `\n\n${inlineMarkdown(inner, baseUrl, mapImageSrc)}\n\n`;
  });
  content = content.replace(/<\/(div|section|article|main|header|footer|aside|thead|tbody|tr)>/gi, "\n\n");
  content = content.replace(/<(div|section|article|main|header|footer|aside|thead|tbody|tr)\b[^>]*>/gi, "\n\n");
  content = content.replace(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi, (_match, inner) => {
    return `${inlineMarkdown(inner, baseUrl, mapImageSrc)} | `;
  });

  return cleanupMarkdown(decodeEntities(stripTags(content)));
}

function inlineMarkdown(html, baseUrl, mapImageSrc = null) {
  let value = String(html || "");
  value = value.replace(/<img\b([^>]*)>/gi, (_match, attrs) => {
    const src = getAttribute(attrs, "src");
    if (!src) return "";
    const alt = inlineText(getAttribute(attrs, "alt") || "");
    return `![${alt}](${resolveImageSrc(src, baseUrl, mapImageSrc)})`;
  });
  value = value.replace(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi, (_match, attrs, inner) => {
    const href = getAttribute(attrs, "href");
    const label = inlineMarkdown(inner, baseUrl, mapImageSrc);
    return href ? `[${label}](${resolveHref(href, baseUrl)})` : label;
  });
  value = value.replace(/<(strong|b)\b[^>]*>([\s\S]*?)<\/\1>/gi, (_match, _tag, inner) => {
    return `**${inlineMarkdown(inner, baseUrl, mapImageSrc)}**`;
  });
  value = value.replace(/<(em|i)\b[^>]*>([\s\S]*?)<\/\1>/gi, (_match, _tag, inner) => {
    return `_${inlineMarkdown(inner, baseUrl, mapImageSrc)}_`;
  });
  value = value.replace(/<code\b[^>]*>([\s\S]*?)<\/code>/gi, (_match, inner) => {
    return `\`${decodeEntities(stripTags(inner)).trim()}\``;
  });
  value = value.replace(/<br\s*\/?>/gi, "\n");
  return inlineText(value);
}

function renderFigureMarkdown(inner, baseUrl, mapImageSrc) {
  const captionMatch = String(inner || "").match(/<figcaption\b[^>]*>([\s\S]*?)<\/figcaption>/i);
  const caption = captionMatch ? inlineMarkdown(captionMatch[1], baseUrl, mapImageSrc) : "";
  const withoutCaption = String(inner || "").replace(/<figcaption\b[^>]*>[\s\S]*?<\/figcaption>/gi, "");
  const body = htmlToMarkdown(withoutCaption, { baseUrl, mapImageSrc });
  return `\n\n${[body, caption ? `_${caption}_` : ""].filter(Boolean).join("\n\n")}\n\n`;
}

function renderTableMarkdown(inner, baseUrl, mapImageSrc) {
  const rows = [];
  for (const rowMatch of String(inner || "").matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const rowHtml = rowMatch[1];
    const cells = [];
    let hasHeader = false;
    for (const cellMatch of rowHtml.matchAll(/<t([dh])\b[^>]*>([\s\S]*?)<\/t\1>/gi)) {
      hasHeader ||= cellMatch[1].toLowerCase() === "h";
      cells.push(escapeTableCell(inlineMarkdown(cellMatch[2], baseUrl, mapImageSrc)));
    }
    if (cells.length) rows.push({ cells, hasHeader });
  }
  if (!rows.length) return "";

  const width = Math.max(...rows.map((row) => row.cells.length));
  const normalizedRows = rows.map((row) => ({
    ...row,
    cells: padCells(row.cells, width)
  }));
  const firstHeaderIndex = normalizedRows.findIndex((row) => row.hasHeader);
  const headerIndex = firstHeaderIndex >= 0 ? firstHeaderIndex : 0;
  const header = normalizedRows[headerIndex].cells;
  const bodyRows = normalizedRows.filter((_row, index) => index !== headerIndex);
  const lines = [
    markdownTableRow(header),
    markdownTableRow(Array.from({ length: width }, () => "---")),
    ...bodyRows.map((row) => markdownTableRow(row.cells))
  ];
  return `\n\n${lines.join("\n")}\n\n`;
}

function escapeTableCell(value) {
  return String(value || "").replace(/\s+/g, " ").replace(/\|/g, "\\|").trim();
}

function padCells(cells, width) {
  return [...cells, ...Array.from({ length: width - cells.length }, () => "")];
}

function markdownTableRow(cells) {
  return `| ${cells.join(" | ")} |`;
}

function calloutKind(tag, attrs) {
  const className = getAttribute(attrs, "class");
  const role = getAttribute(attrs, "role");
  const label = getAttribute(attrs, "aria-label");
  const source = `${className} ${role} ${label}`.toLowerCase();
  if (/\b(?:warning|caution|danger)\b/.test(source)) return "WARNING";
  if (/\b(?:important)\b/.test(source)) return "IMPORTANT";
  if (/\b(?:tip|hint)\b/.test(source)) return "TIP";
  if (/\b(?:note|notice|admonition)\b/.test(source)) return "NOTE";
  if (tag.toLowerCase() === "aside") return "ASIDE";
  return "";
}

function toBlockquote(marker, body) {
  const lines = [marker, ...String(body || "").split("\n")];
  return lines.map((line) => (line ? `> ${line}` : ">")).join("\n");
}

function inlineText(value) {
  return decodeEntities(stripTags(value)).replace(/[ \t]+/g, " ").trim();
}

function stripTags(value) {
  return String(value || "").replace(/<[^>]+>/g, "");
}

function cleanupMarkdown(value) {
  return value
    .split("\n")
    .map((line) => line.replace(/[ \t]+$/g, ""))
    .join("\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function getAttribute(attrs, name) {
  const pattern = new RegExp(`${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'>]+))`, "i");
  const match = String(attrs || "").match(pattern);
  return match ? decodeEntities(match[1] ?? match[2] ?? match[3] ?? "") : "";
}

function detectCodeLanguage(preAttrs, inner) {
  const codeAttrs = String(inner || "").match(/<code\b([^>]*)>/i)?.[1] || "";
  const candidates = [codeAttrs, preAttrs];
  for (const attrs of candidates) {
    const explicit = getAttribute(attrs, "data-language") || getAttribute(attrs, "data-lang") || getAttribute(attrs, "lang");
    if (explicit) return normalizeCodeLanguage(explicit);

    const className = getAttribute(attrs, "class");
    const classMatch = className.match(/\b(?:language|lang|brush|sourceCode)-?([a-z0-9_+.-]+)\b/i);
    if (classMatch) return normalizeCodeLanguage(classMatch[1]);
  }
  return "";
}

function normalizeCodeLanguage(value) {
  const language = String(value || "").trim().replace(/^language-/i, "");
  return /^[a-z0-9_+.-]+$/i.test(language) ? language : "";
}

function resolveHref(href, baseUrl) {
  if (!baseUrl) return href;
  try {
    return new URL(href, baseUrl).href;
  } catch {
    return href;
  }
}

function resolveImageSrc(src, baseUrl, mapImageSrc) {
  const absoluteUrl = resolveHref(src, baseUrl);
  return typeof mapImageSrc === "function" ? mapImageSrc(absoluteUrl) : absoluteUrl;
}

function decodeEntities(value) {
  return String(value || "").replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (_match, entity) => {
    if (entity.startsWith("#x")) return String.fromCodePoint(Number.parseInt(entity.slice(2), 16));
    if (entity.startsWith("#")) return String.fromCodePoint(Number.parseInt(entity.slice(1), 10));
    return ENTITY_MAP[entity.toLowerCase()] ?? `&${entity};`;
  });
}
