import assert from "node:assert/strict";
import test from "node:test";

import { htmlToMarkdown } from "../src/markdown.js";

test("mechanically converts common HTML blocks to markdown", () => {
  const markdown = htmlToMarkdown(
    `
      <html><body>
        <h1>Chapter 1</h1>
        <p>Hello <strong>world</strong> and <em>agents</em>.</p>
        <ul><li>First</li><li>Second</li></ul>
        <pre><code>const x = 1;</code></pre>
        <p><a href="/next.html">Next</a></p>
        <img src="images/figure.png" alt="Figure">
      </body></html>
    `,
    { baseUrl: "http://127.0.0.1:8081/library/view/book/123/ch01.html" }
  );

  assert.match(markdown, /^# Chapter 1/m);
  assert.match(markdown, /Hello \*\*world\*\* and _agents_\./);
  assert.match(markdown, /- First/);
  assert.match(markdown, /```[\s\S]*const x = 1;[\s\S]*```/);
  assert.match(markdown, /\[Next\]\(http:\/\/127\.0\.0\.1:8081\/next\.html\)/);
  assert.match(markdown, /!\[Figure\]\(http:\/\/127\.0\.0\.1:8081\/library\/view\/book\/123\/images\/figure\.png\)/);
});

test("drops scripts and styles without interpreting content", () => {
  const markdown = htmlToMarkdown("<style>.x{}</style><script>alert(1)</script><p>Visible</p>");

  assert.equal(markdown.trim(), "Visible");
});

test("rewrites image sources when an image mapper is provided", () => {
  const markdown = htmlToMarkdown(
    '<p><img src="assets/diagram.png" alt="Diagram"></p>',
    {
      baseUrl: "http://127.0.0.1:8081/api/v2/epubs/urn:orm:book:123/files/ch01.html",
      mapImageSrc: (absoluteUrl) => {
        assert.equal(absoluteUrl, "http://127.0.0.1:8081/api/v2/epubs/urn:orm:book:123/files/assets/diagram.png");
        return "../assets/diagram.png";
      }
    }
  );

  assert.equal(markdown, "![Diagram](../assets/diagram.png)");
});

test("preserves technical structures without semantic enrichment", () => {
  const markdown = htmlToMarkdown(
    `
      <article>
        <pre><code class="language-js">const x = 1;</code></pre>
        <table>
          <thead><tr><th>Option</th><th>Meaning</th></tr></thead>
          <tbody><tr><td><code>--dry-run</code></td><td>Preview only</td></tr></tbody>
        </table>
        <figure>
          <img src="images/flow.png" alt="Flow">
          <figcaption>Figure 1. Tool flow</figcaption>
        </figure>
        <div class="warning"><p>Check credentials before running.</p></div>
        <p><span class="math">E = mc^2</span></p>
      </article>
    `,
    { baseUrl: "http://127.0.0.1:8081/library/view/book/123/ch01.html" }
  );

  assert.match(markdown, /```js\nconst x = 1;\n```/);
  assert.match(markdown, /\| Option \| Meaning \|/);
  assert.match(markdown, /\| `--dry-run` \| Preview only \|/);
  assert.match(markdown, /!\[Flow\]\(http:\/\/127\.0\.0\.1:8081\/library\/view\/book\/123\/images\/flow\.png\)/);
  assert.match(markdown, /_Figure 1\. Tool flow_/);
  assert.match(markdown, /> \[!WARNING\]\n> Check credentials before running\./);
  assert.match(markdown, /E = mc\^2/);
});
