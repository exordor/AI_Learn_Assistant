const state = {
  book: null,
  asking: false
};

const elements = {
  answer: document.querySelector("#answer"),
  askForm: document.querySelector("#ask-form"),
  assetCount: document.querySelector("#asset-count"),
  chapterCount: document.querySelector("#chapter-count"),
  chapterList: document.querySelector("#chapter-list"),
  chunkCount: document.querySelector("#chunk-count"),
  citations: document.querySelector("#citations"),
  evidenceQuality: document.querySelector("#evidence-quality"),
  exportRoot: document.querySelector("#export-root"),
  libraryForm: document.querySelector("#library-form"),
  libraryQuery: document.querySelector("#library-query"),
  libraryResults: document.querySelector("#library-results"),
  libraryToc: document.querySelector("#library-toc"),
  recommendButton: document.querySelector("#recommend-button"),
  question: document.querySelector("#question"),
  searchButton: document.querySelector("#search-button"),
  status: document.querySelector("#status"),
  title: document.querySelector("#book-title")
};

elements.askForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  await ask();
});

elements.searchButton.addEventListener("click", async () => {
  await searchOnly();
});

elements.libraryForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  await searchLibrary(false);
});

elements.recommendButton.addEventListener("click", async () => {
  await searchLibrary(true);
});

loadBook().catch((error) => showError(error.message));

async function loadBook() {
  setStatus("Loading");
  const response = await fetchJson("/api/book");
  state.book = response;
  elements.title.textContent = response.book.title || response.book.identifier || "Untitled book";
  elements.chapterCount.textContent = response.summary.chapterCount;
  elements.assetCount.textContent = response.summary.assetCount;
  elements.chunkCount.textContent = response.summary.chunkCount;
  elements.exportRoot.textContent = response.storage?.exportDir || "-";
  renderChapters(response.chapters || []);
  setStatus("Ready");
}

async function ask() {
  const question = elements.question.value.trim();
  if (!question) {
    showError("请输入问题。");
    return;
  }

  setBusy(true, "Asking");
  clearError();

  try {
    const result = await fetchJson("/api/ask", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ question })
    });
    elements.answer.textContent = result.answer || "";
    elements.answer.classList.toggle("empty", !result.answer);
    renderEvidenceQuality(result.evidence_quality);
    renderCitations(result.citations || []);
    setStatus("Ready");
  } catch (error) {
    showError(error.message);
  } finally {
    setBusy(false);
  }
}

async function searchOnly() {
  const question = elements.question.value.trim();
  if (!question) {
    showError("请输入检索词。");
    return;
  }

  setBusy(true, "Searching");
  clearError();

  try {
    const result = await fetchJson(`/api/chunks?query=${encodeURIComponent(question)}`);
    elements.answer.textContent = "已完成关键词检索。点击 Ask 可将这些片段作为模型上下文。";
    elements.answer.classList.remove("empty");
    renderEvidenceQuality(null);
    renderCitations(result.results || []);
    setStatus("Ready");
  } catch (error) {
    showError(error.message);
  } finally {
    setBusy(false);
  }
}

async function searchLibrary(recommend) {
  const query = elements.libraryQuery.value.trim();
  if (!query) {
    showError("请输入网站图书搜索词。");
    return;
  }

  setBusy(true, recommend ? "Recommending" : "Searching books");
  clearError();

  try {
    const withToc = elements.libraryToc.checked;
    const result = recommend
      ? await fetchJson("/api/library/recommend", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ query, limit: 8, with_toc: withToc })
        })
      : await fetchJson(`/api/library/search?query=${encodeURIComponent(query)}&limit=8&with_toc=${withToc ? 1 : 0}`);
    renderLibraryResults(result);
    setStatus("Ready");
  } catch (error) {
    showError(error.message);
  } finally {
    setBusy(false);
  }
}

async function fetchJson(url, options) {
  const response = await fetch(url, options);
  const text = await response.text();
  const json = text ? JSON.parse(text) : {};
  if (!response.ok) {
    throw new Error(json.error || `Request failed with ${response.status}`);
  }
  return json;
}

function renderChapters(chapters) {
  elements.chapterList.replaceChildren();

  for (const chapter of chapters) {
    const link = document.createElement("a");
    link.className = "chapter-link";
    link.href = chapter.path ? `/${chapter.path}` : "#";
    link.target = "_blank";
    link.rel = "noreferrer";
    link.textContent = `${chapter.index + 1}. ${chapter.title || chapter.id}`;
    elements.chapterList.append(link);
  }
}

function renderCitations(citations) {
  elements.citations.replaceChildren();

  if (citations.length === 0) {
    elements.citations.textContent = "没有匹配到片段。";
    elements.citations.classList.add("empty");
    return;
  }

  elements.citations.classList.remove("empty");
  for (const citation of citations) {
    const item = document.createElement("section");
    item.className = "citation";

    const header = document.createElement("div");
    header.className = "citation-header";

    const titleGroup = document.createElement("div");
    const title = document.createElement("div");
    title.className = "citation-title";
    title.textContent = citation.chapter_title || citation.chapter_id || "Untitled chapter";
    const meta = document.createElement("div");
    meta.className = "citation-meta";
    meta.textContent = `chapter ${formatIndex(citation.chapter_index)} · chunk ${formatIndex(citation.chunk_index)} · score ${citation.score}`;
    titleGroup.append(title, meta);

    const badge = document.createElement("span");
    badge.className = "citation-badge";
    badge.textContent = citation.citation_id || "C?";

    header.append(titleGroup, badge);

    const body = document.createElement("p");
    body.textContent = citation.preview || citation.text || "";

    item.append(header, body);

    if (citation.chapter_path) {
      const link = document.createElement("a");
      link.href = `/${citation.chapter_path}`;
      link.target = "_blank";
      link.rel = "noreferrer";
      link.textContent = "Open Markdown source";
      item.append(link);
    }

    elements.citations.append(item);
  }
}

function renderEvidenceQuality(evidence) {
  if (!evidence) {
    elements.evidenceQuality.textContent = "Evidence quality: -";
    elements.evidenceQuality.className = "evidence empty";
    return;
  }

  const percent = Math.round((evidence.coverage || 0) * 100);
  elements.evidenceQuality.textContent = `Evidence quality: ${evidence.quality} · ${percent}% token coverage`;
  elements.evidenceQuality.className = `evidence evidence-${evidence.quality || "unknown"}`;
}

function renderLibraryResults(result) {
  elements.libraryResults.replaceChildren();

  if (!result.results || result.results.length === 0) {
    elements.libraryResults.textContent = "没有找到网站图书。";
    elements.libraryResults.classList.add("empty");
    return;
  }

  elements.libraryResults.classList.remove("empty");

  if (result.rule_summary || result.ai_summary || result.recommended_order?.length) {
    const summary = document.createElement("section");
    summary.className = "library-summary";
    if (result.rule_summary) {
      const rule = document.createElement("p");
      rule.textContent = result.rule_summary;
      summary.append(rule);
    }
    if (result.ai_summary) {
      const ai = document.createElement("p");
      ai.textContent = result.ai_summary;
      summary.append(ai);
    }
    if (result.recommended_order?.length) {
      const list = document.createElement("ol");
      for (const item of result.recommended_order) {
        const li = document.createElement("li");
        li.textContent = `${item.title} - ${item.reason}`;
        list.append(li);
      }
      summary.append(list);
    }
    if (result.warnings?.length) {
      const warning = document.createElement("p");
      warning.className = "warning";
      warning.textContent = result.warnings.join(" ");
      summary.append(warning);
    }
    elements.libraryResults.append(summary);
  }

  for (const book of result.results) {
    const card = document.createElement("article");
    card.className = "library-card";

    const title = document.createElement("h3");
    const link = document.createElement("a");
    link.href = book.absolute_web_url || book.web_url || "#";
    link.target = "_blank";
    link.rel = "noreferrer";
    link.textContent = book.title || "Untitled";
    title.append(link);

    const meta = document.createElement("div");
    meta.className = "citation-meta";
    meta.textContent = [
      book.authors?.length ? book.authors.join(", ") : "",
      book.publishers?.length ? book.publishers.join(", ") : "",
      book.issued ? book.issued.slice(0, 10) : "",
      book.page_count ? `${book.page_count} pages` : ""
    ].filter(Boolean).join(" · ");

    const desc = document.createElement("p");
    desc.textContent = book.description || "No description.";

    const command = document.createElement("code");
    command.textContent = book.export_command || "";

    const exportRow = document.createElement("div");
    exportRow.className = "export-row";
    const exportButton = document.createElement("button");
    exportButton.type = "button";
    exportButton.className = "secondary";
    exportButton.textContent = "Export";
    exportButton.disabled = !book.absolute_web_url;
    exportButton.addEventListener("click", async () => {
      await exportLibraryBook(book, exportButton);
    });
    exportRow.append(command, exportButton);

    card.append(title, meta, desc, exportRow);

    if (book.toc_headings?.length) {
      const toc = document.createElement("div");
      toc.className = "toc";
      toc.textContent = `TOC: ${book.toc_headings.slice(0, 8).join(" / ")}`;
      card.append(toc);
    }

    elements.libraryResults.append(card);
  }
}

async function exportLibraryBook(book, button) {
  const bookUrl = book.absolute_web_url || book.web_url || "";
  if (!bookUrl) {
    showError("缺少可导出的图书 URL。");
    return;
  }

  const originalLabel = button.textContent;
  button.textContent = "Exporting";
  setBusy(true, "Exporting");
  clearError();

  try {
    const result = await fetchJson("/api/library/export", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ url: bookUrl })
    });
    await loadBook();
    elements.answer.textContent = `导出完成：${result.loadedBook?.title || book.title || "Untitled"}\n${result.exportDir}\n${result.chapterCount} chapters · ${result.chunkCount} chunks`;
    elements.answer.classList.remove("empty");
    renderCitations([]);
    setStatus("Ready");
  } catch (error) {
    showError(error.message);
  } finally {
    button.textContent = originalLabel;
    setBusy(false);
  }
}

function formatIndex(value) {
  return Number.isInteger(value) ? value : "-";
}

function setBusy(isBusy, label = "Ready") {
  state.asking = isBusy;
  document.querySelectorAll("button").forEach((button) => {
    button.disabled = isBusy;
  });
  if (isBusy) {
    setStatus(label);
  }
}

function setStatus(message) {
  elements.status.textContent = message;
}

function showError(message) {
  elements.status.textContent = "Error";
  elements.status.classList.add("error");
  elements.answer.textContent = message;
  elements.answer.classList.remove("empty");
}

function clearError() {
  elements.status.classList.remove("error");
}
