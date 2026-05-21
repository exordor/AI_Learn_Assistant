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

  content = content.replace(/<pre\b[^>]*>([\s\S]*?)<\/pre>/gi, (_match, inner) => {
    const code = decodeEntities(stripTags(inner)).replace(/^\n+|\n+$/g, "");
    return `\n\n\`\`\`\n${code}\n\`\`\`\n\n`;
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

  content = content.replace(/<li\b[^>]*>([\s\S]*?)<\/li>/gi, (_match, inner) => {
    return `\n- ${inlineMarkdown(inner, baseUrl, mapImageSrc).replace(/\s*\n+\s*/g, " ").trim()}`;
  });
  content = content.replace(/<\/?(ul|ol)\b[^>]*>/gi, "\n\n");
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
  content = content.replace(/<\/(div|section|article|main|header|footer|aside|table|thead|tbody|tr)>/gi, "\n\n");
  content = content.replace(/<(div|section|article|main|header|footer|aside|table|thead|tbody|tr)\b[^>]*>/gi, "\n\n");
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
