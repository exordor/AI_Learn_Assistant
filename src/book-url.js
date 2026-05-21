export function parseBookTarget(input) {
  const url = new URL(input);
  const match = url.pathname.match(/^\/library\/view\/([^/]+)\/([^/]+)(?:\/.*)?$/);
  if (!match) {
    throw new Error("Expected a book URL like /library/view/<slug>/<book-id>/");
  }

  const slug = decodeURIComponent(match[1]);
  const bookId = decodeURIComponent(match[2]);
  if (!bookId.trim()) {
    throw new Error("Book URL does not include a book identifier");
  }

  const bookOurn = bookId.startsWith("urn:orm:book:") ? bookId : `urn:orm:book:${bookId}`;
  const bookPath = `/library/view/${encodeURIComponent(slug)}/${encodeURIComponent(bookId)}/`;

  return {
    inputUrl: url.href,
    origin: url.origin,
    slug,
    bookId,
    bookOurn,
    bookPath,
    bookUrl: `${url.origin}${bookPath}`,
    metadataUrl: `${url.origin}/api/v2/epubs/${bookOurn}/`
  };
}
