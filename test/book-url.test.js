import assert from "node:assert/strict";
import test from "node:test";

import { parseBookTarget } from "../src/book-url.js";

test("parses a book URL with a chapter and fragment", () => {
  const target = parseBookTarget(
    "http://127.0.0.1:8081/library/view/building-applications-with/9781098176495/preface01.html#preface_acknowledgments"
  );

  assert.equal(target.origin, "http://127.0.0.1:8081");
  assert.equal(target.slug, "building-applications-with");
  assert.equal(target.bookId, "9781098176495");
  assert.equal(target.bookOurn, "urn:orm:book:9781098176495");
  assert.equal(target.bookPath, "/library/view/building-applications-with/9781098176495/");
  assert.equal(target.metadataUrl, "http://127.0.0.1:8081/api/v2/epubs/urn:orm:book:9781098176495/");
});

test("rejects non book-view URLs", () => {
  assert.throws(
    () => parseBookTarget("http://127.0.0.1:8081/home/"),
    /Expected a book URL/
  );
});
