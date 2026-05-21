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

loadBook().catch((error) => showError(error.message));

async function loadBook() {
  setStatus("Loading");
  const response = await fetchJson("/api/book");
  state.book = response;
  elements.title.textContent = response.book.title || response.book.identifier || "Untitled book";
  elements.chapterCount.textContent = response.summary.chapterCount;
  elements.assetCount.textContent = response.summary.assetCount;
  elements.chunkCount.textContent = response.summary.chunkCount;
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
    renderCitations(result.results || []);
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
