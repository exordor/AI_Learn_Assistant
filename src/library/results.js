export function normalizeSearchResult(raw, { origin }) {
  const webUrl = raw.web_url || "";
  const absoluteWebUrl = webUrl ? new URL(webUrl, origin).href : "";
  return {
    title: raw.title || "",
    authors: normalizeList(raw.authors),
    publishers: normalizeList(raw.publishers),
    issued: raw.issued || raw.publication_date || "",
    description: stripHtml(raw.description || raw.descriptions?.["text/html"] || raw.descriptions?.["text/plain"] || ""),
    topics: normalizeTopics(raw),
    page_count: raw.page_count ?? raw.virtual_pages ?? null,
    minutes_required: raw.minutes_required ?? null,
    rating: raw.average_rating ?? null,
    reviews: raw.number_of_reviews ?? null,
    popularity: raw.popularity ?? null,
    web_url: webUrl,
    absolute_web_url: absoluteWebUrl,
    cover_url: raw.cover_url ? new URL(raw.cover_url, origin).href : "",
    export_command: absoluteWebUrl ? `npm run export:book -- --url ${JSON.stringify(absoluteWebUrl)}` : "",
    ourn: raw.ourn || "",
    identifier: raw.archive_id || raw.identifier || "",
    isbn: raw.isbn || "",
    content_format: raw.content_format || raw.format || "",
    toc_headings: []
  };
}

export function stripHtml(value) {
  return decodeEntities(
    String(value || "")
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim()
  ).replace(/\s+/g, " ").trim();
}

function normalizeList(value) {
  if (!Array.isArray(value)) return [];
  return value.map((item) => String(item || "").trim()).filter(Boolean);
}

function normalizeTopics(raw) {
  if (Array.isArray(raw.topics_payload) && raw.topics_payload.length) {
    return raw.topics_payload.map((topic) => topic.name || topic.slug || topic.uuid).filter(Boolean);
  }
  return normalizeList(raw.topics);
}

function decodeEntities(value) {
  return String(value)
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}
