const LANGUAGE_KEY = "ai-learn-assistant-language";
const DEFAULT_LANGUAGE = "zh";

const translations = {
  zh: {
    pageTitle: "本地图书教练",
    bookPackageAria: "图书包",
    languageAria: "语言",
    brandTitle: "图书教练",
    brandSubtitle: "本地学习层",
    packageTitle: "图书包",
    loading: "加载中...",
    statChapters: "章节",
    statAssets: "资源",
    statChunks: "片段",
    exportRoot: "导出目录",
    chaptersTitle: "章节",
    qaTitle: "Codex 本地上下文",
    qaSubtitle: "检索片段、检查证据，并管理本地学习工作区。",
    ready: "就绪",
    questionLabel: "问题",
    questionPlaceholder: "例如：这本书如何描述工具调用？",
    createSessionButton: "创建学习会话",
    searchChunksButton: "检索片段",
    libraryTitle: "搜索网站图书",
    librarySubtitle: "搜索本地网站图书库，并生成实用阅读顺序。",
    libraryQueryLabel: "搜索词",
    libraryQueryPlaceholder: "人工智能智能体",
    includeToc: "包含目录",
    searchBooksButton: "搜索图书",
    recommendButton: "推荐顺序",
    libraryEmpty: "搜索网站图书以比较候选项。",
    answerTitle: "本地上下文",
    evidenceEmpty: "证据质量：-",
    answerEmpty: "尚未检索。",
    citationsTitle: "引用片段",
    citationsEmpty: "检索后显示匹配片段。",
    statusLoading: "加载中",
    statusCreatingSession: "创建会话中",
    statusLoadingSessions: "加载会话中",
    statusSearching: "检索中",
    statusSearchingBooks: "搜索图书中",
    statusRecommending: "推荐中",
    statusExporting: "导出中",
    statusError: "错误",
    requiredSearch: "请输入检索词。",
    requiredLibrarySearch: "请输入网站图书搜索词。",
    requestFailed: "请求失败，状态码 {status}。",
    untitledBook: "未命名图书",
    untitledChapter: "未命名章节",
    searchDone: "关键词检索已完成。Codex 可使用这些引用片段自行推理回答。",
    noCitations: "没有匹配到片段。",
    citationMeta: "章节 {chapter} · 片段 {chunk} · 分数 {score}",
    openMarkdownSource: "打开源文件",
    evidenceQuality: "证据质量：{quality} · {percent}% 词元覆盖率",
    evidenceStrong: "强",
    evidencePartial: "部分",
    evidenceInsufficient: "不足",
    evidenceUnknown: "未知",
    noLibraryResults: "没有找到网站图书。",
    libraryResultCount: "找到 {count} 本网站图书。",
    aiSummaryLabel: "可选模型摘要",
    sessionsTitle: "学习工作区",
    sessionsEmpty: "还没有会话、笔记或实验。",
    sessionsCount: "{sessions} 个会话 · {notes} 条笔记 · {labs} 个实验",
    sessionCreated: "已创建学习会话：{id}\n{path}",
    warningMissingApiKey: "缺少 AI_API_KEY，已使用规则推荐。",
    pages: "{count} 页",
    noDescription: "暂无描述。",
    exportButton: "导出",
    exportingButton: "导出中",
    missingBookUrl: "缺少可导出的图书 URL。",
    exportComplete: "导出完成：{title}\n{dir}\n{chapters} 个章节 · {chunks} 个片段",
    tocPrefix: "目录："
  },
  en: {
    pageTitle: "Local Book Coach",
    bookPackageAria: "Book package",
    languageAria: "Language",
    brandTitle: "Book Coach",
    brandSubtitle: "Local learning layer",
    packageTitle: "Book Package",
    loading: "Loading...",
    statChapters: "Chapters",
    statAssets: "Assets",
    statChunks: "Chunks",
    exportRoot: "Export Root",
    chaptersTitle: "Chapters",
    qaTitle: "Codex Local Context",
    qaSubtitle: "Retrieve chunks, inspect evidence, and manage local study workspace files.",
    ready: "Ready",
    questionLabel: "Question",
    questionPlaceholder: "Example: How does this book describe tool use?",
    createSessionButton: "Create Session",
    searchChunksButton: "Search Chunks",
    libraryTitle: "Search Website Books",
    librarySubtitle: "Search the local website library and build a practical reading order.",
    libraryQueryLabel: "Search Query",
    libraryQueryPlaceholder: "ai agents",
    includeToc: "Include TOC",
    searchBooksButton: "Search Books",
    recommendButton: "Recommend Order",
    libraryEmpty: "Search website books to compare candidates.",
    answerTitle: "Local Context",
    evidenceEmpty: "Evidence quality: -",
    answerEmpty: "No retrieval yet.",
    citationsTitle: "Cited Chunks",
    citationsEmpty: "Matched chunks will appear after retrieval.",
    statusLoading: "Loading",
    statusCreatingSession: "Creating Session",
    statusLoadingSessions: "Loading Sessions",
    statusSearching: "Searching",
    statusSearchingBooks: "Searching Books",
    statusRecommending: "Recommending",
    statusExporting: "Exporting",
    statusError: "Error",
    requiredSearch: "Enter search terms.",
    requiredLibrarySearch: "Enter website book search terms.",
    requestFailed: "Request failed with status {status}.",
    untitledBook: "Untitled book",
    untitledChapter: "Untitled chapter",
    searchDone: "Keyword search completed. Codex can reason from these cited chunks.",
    noCitations: "No matching chunks.",
    citationMeta: "chapter {chapter} · chunk {chunk} · score {score}",
    openMarkdownSource: "Open Source File",
    evidenceQuality: "Evidence quality: {quality} · {percent}% token coverage",
    evidenceStrong: "strong",
    evidencePartial: "partial",
    evidenceInsufficient: "insufficient",
    evidenceUnknown: "unknown",
    noLibraryResults: "No website books found.",
    libraryResultCount: "Found {count} website book matches.",
    aiSummaryLabel: "Optional model summary",
    sessionsTitle: "Study Workspace",
    sessionsEmpty: "No sessions, notes, or labs yet.",
    sessionsCount: "{sessions} sessions · {notes} notes · {labs} labs",
    sessionCreated: "Created study session: {id}\n{path}",
    warningMissingApiKey: "AI_API_KEY is missing; using rule-based recommendations.",
    pages: "{count} pages",
    noDescription: "No description.",
    exportButton: "Export",
    exportingButton: "Exporting",
    missingBookUrl: "Missing an exportable book URL.",
    exportComplete: "Export complete: {title}\n{dir}\n{chapters} chapters · {chunks} chunks",
    tocPrefix: "TOC:"
  }
};

const state = {
  book: null,
  asking: false,
  language: readSavedLanguage(),
  chapters: [],
  citations: [],
  citationsInitialized: false,
  evidence: null,
  libraryResult: null,
  sessionsResult: null,
  statusKey: "ready",
  answer: {
    key: "answerEmpty",
    args: {},
    text: "",
    empty: true
  }
};

const elements = {
  answer: document.querySelector("#answer"),
  askForm: document.querySelector("#ask-form"),
  assetCount: document.querySelector("#asset-count"),
  chapterCount: document.querySelector("#chapter-count"),
  chapterList: document.querySelector("#chapter-list"),
  chunkCount: document.querySelector("#chunk-count"),
  citations: document.querySelector("#citations"),
  createSessionButton: document.querySelector("#create-session-button"),
  evidenceQuality: document.querySelector("#evidence-quality"),
  exportRoot: document.querySelector("#export-root"),
  languageButtons: document.querySelectorAll("[data-language]"),
  libraryForm: document.querySelector("#library-form"),
  libraryQuery: document.querySelector("#library-query"),
  libraryResults: document.querySelector("#library-results"),
  libraryToc: document.querySelector("#library-toc"),
  recommendButton: document.querySelector("#recommend-button"),
  question: document.querySelector("#question"),
  searchButton: document.querySelector("#search-button"),
  sessions: document.querySelector("#sessions"),
  status: document.querySelector("#status"),
  title: document.querySelector("#book-title")
};

for (const button of elements.languageButtons) {
  button.addEventListener("click", () => setLanguage(button.dataset.language));
}

elements.askForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  await searchOnly();
});

elements.createSessionButton.addEventListener("click", async () => {
  await createSession();
});

elements.libraryForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  await searchLibrary(false);
});

elements.recommendButton.addEventListener("click", async () => {
  await searchLibrary(true);
});

applyLanguage();
loadBook().catch((error) => showError(error.message));

async function loadBook() {
  setStatus("statusLoading");
  const response = await fetchJson("/api/book");
  state.book = response;
  state.chapters = response.chapters || [];
  elements.title.textContent = response.book.title || response.book.identifier || t("untitledBook");
  elements.chapterCount.textContent = response.summary.chapterCount;
  elements.assetCount.textContent = response.summary.assetCount;
  elements.chunkCount.textContent = response.summary.chunkCount;
  elements.exportRoot.textContent = response.storage?.exportDir || "-";
  renderChapters();
  await loadSessions();
  setStatus("ready");
}

async function searchOnly() {
  const question = elements.question.value.trim();
  if (!question) {
    showError(t("requiredSearch"));
    return;
  }

  setBusy(true, "statusSearching");
  clearError();

  try {
    const result = await fetchJson(`/api/chunks?query=${encodeURIComponent(question)}`);
    setAnswerMessage("searchDone", {}, { empty: false });
    renderEvidenceQuality(result.evidence_quality);
    renderCitations(result.citations || result.results || []);
    setStatus("ready");
  } catch (error) {
    showError(error.message);
  } finally {
    setBusy(false);
  }
}

async function createSession() {
  const query = elements.question.value.trim();
  setBusy(true, "statusCreatingSession");
  clearError();

  try {
    const result = await fetchJson("/api/sessions", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        title: query ? `Study context: ${query}` : "Study session",
        query
      })
    });
    setAnswerMessage("sessionCreated", {
      id: result.session.id,
      path: result.session.paths.context_markdown
    }, { empty: false });
    renderEvidenceQuality(result.session.evidence_quality);
    renderCitations(result.session.citations || []);
    await loadSessions();
    setStatus("ready");
  } catch (error) {
    showError(error.message);
  } finally {
    setBusy(false);
  }
}

async function loadSessions() {
  const result = await fetchJson("/api/sessions");
  renderSessions(result);
}

async function searchLibrary(recommend) {
  const query = elements.libraryQuery.value.trim();
  if (!query) {
    showError(t("requiredLibrarySearch"));
    return;
  }

  setBusy(true, recommend ? "statusRecommending" : "statusSearchingBooks");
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
    setStatus("ready");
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
    throw new Error(json.error || t("requestFailed", { status: response.status }));
  }
  return json;
}

function renderChapters(chapters = state.chapters) {
  state.chapters = chapters;
  elements.chapterList.replaceChildren();

  for (const chapter of chapters) {
    const link = document.createElement("a");
    link.className = "chapter-link";
    link.href = chapter.path ? `/${chapter.path}` : "#";
    link.target = "_blank";
    link.rel = "noreferrer";
    link.textContent = `${chapter.index + 1}. ${chapter.title || chapter.id || t("untitledChapter")}`;
    elements.chapterList.append(link);
  }
}

function renderCitations(citations = state.citations, { touched = true } = {}) {
  state.citations = citations;
  if (touched) state.citationsInitialized = true;
  elements.citations.replaceChildren();

  if (citations.length === 0) {
    elements.citations.textContent = state.citationsInitialized ? t("noCitations") : t("citationsEmpty");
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
    title.textContent = citation.chapter_title || citation.chapter_id || t("untitledChapter");
    const meta = document.createElement("div");
    meta.className = "citation-meta";
    meta.textContent = t("citationMeta", {
      chapter: formatIndex(citation.chapter_index),
      chunk: formatIndex(citation.chunk_index),
      score: citation.score
    });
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
      link.textContent = t("openMarkdownSource");
      item.append(link);
    }

    elements.citations.append(item);
  }
}

function renderEvidenceQuality(evidence = state.evidence) {
  state.evidence = evidence;
  if (!evidence) {
    elements.evidenceQuality.textContent = t("evidenceEmpty");
    elements.evidenceQuality.className = "evidence empty";
    return;
  }

  const percent = Math.round((evidence.coverage || 0) * 100);
  elements.evidenceQuality.textContent = t("evidenceQuality", {
    quality: evidenceLabel(evidence.quality),
    percent
  });
  elements.evidenceQuality.className = `evidence evidence-${evidence.quality || "unknown"}`;
}

function renderSessions(result = state.sessionsResult) {
  state.sessionsResult = result;
  elements.sessions.replaceChildren();

  if (!result || (!result.sessions?.length && !result.notes?.length && !result.labs?.length)) {
    elements.sessions.textContent = t("sessionsEmpty");
    elements.sessions.classList.add("empty");
    return;
  }

  elements.sessions.classList.remove("empty");

  const summary = document.createElement("p");
  summary.className = "workspace-summary";
  summary.textContent = t("sessionsCount", {
    sessions: result.sessions?.length || 0,
    notes: result.notes?.length || 0,
    labs: result.labs?.length || 0
  });
  elements.sessions.append(summary);

  for (const item of [...(result.sessions || []), ...(result.notes || []), ...(result.labs || [])]) {
    const row = document.createElement("section");
    row.className = "workspace-record";

    const title = document.createElement("div");
    title.className = "citation-title";
    title.textContent = item.title || item.id;

    const meta = document.createElement("div");
    meta.className = "citation-meta";
    meta.textContent = `${item.type || "record"} · ${item.id}`;

    row.append(title, meta);
    elements.sessions.append(row);
  }
}

function renderLibraryResults(result = state.libraryResult) {
  state.libraryResult = result;
  elements.libraryResults.replaceChildren();

  if (!result || !result.results || result.results.length === 0) {
    elements.libraryResults.textContent = result ? t("noLibraryResults") : t("libraryEmpty");
    elements.libraryResults.classList.add("empty");
    return;
  }

  elements.libraryResults.classList.remove("empty");

  if (result.rule_summary || result.ai_summary || result.recommended_order?.length || result.warnings?.length) {
    const summary = document.createElement("section");
    summary.className = "library-summary";

    const count = document.createElement("p");
    count.textContent = t("libraryResultCount", { count: result.results.length });
    summary.append(count);

    if (result.ai_summary) {
      const ai = document.createElement("p");
      ai.textContent = `${t("aiSummaryLabel")}：${result.ai_summary}`;
      summary.append(ai);
    }
    if (result.recommended_order?.length) {
      const list = document.createElement("ol");
      for (const item of result.recommended_order) {
        const li = document.createElement("li");
        li.textContent = item.reason ? `${item.title} - ${item.reason}` : item.title;
        list.append(li);
      }
      summary.append(list);
    }
    if (result.warnings?.length) {
      const warning = document.createElement("p");
      warning.className = "warning";
      warning.textContent = result.warnings.map(formatWarning).join(" ");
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
    link.textContent = book.title || t("untitledBook");
    title.append(link);

    const meta = document.createElement("div");
    meta.className = "citation-meta";
    meta.textContent = [
      book.authors?.length ? book.authors.join(", ") : "",
      book.publishers?.length ? book.publishers.join(", ") : "",
      book.issued ? book.issued.slice(0, 10) : "",
      book.page_count ? t("pages", { count: book.page_count }) : ""
    ].filter(Boolean).join(" · ");

    const desc = document.createElement("p");
    desc.textContent = book.description || t("noDescription");

    const command = document.createElement("code");
    command.textContent = book.export_command || "";

    const exportRow = document.createElement("div");
    exportRow.className = "export-row";
    const exportButton = document.createElement("button");
    exportButton.type = "button";
    exportButton.className = "secondary";
    exportButton.textContent = t("exportButton");
    exportButton.disabled = !book.absolute_web_url;
    exportButton.addEventListener("click", async () => {
      await exportLibraryBook(book, exportButton);
    });
    exportRow.append(command, exportButton);

    card.append(title, meta, desc, exportRow);

    if (book.toc_headings?.length) {
      const toc = document.createElement("div");
      toc.className = "toc";
      toc.textContent = `${t("tocPrefix")} ${book.toc_headings.slice(0, 8).join(" / ")}`;
      card.append(toc);
    }

    elements.libraryResults.append(card);
  }
}

async function exportLibraryBook(book, button) {
  const bookUrl = book.absolute_web_url || book.web_url || "";
  if (!bookUrl) {
    showError(t("missingBookUrl"));
    return;
  }

  const originalLabel = button.textContent;
  button.textContent = t("exportingButton");
  setBusy(true, "statusExporting");
  clearError();

  try {
    const result = await fetchJson("/api/library/export", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ url: bookUrl })
    });
    await loadBook();
    setAnswerMessage("exportComplete", {
      title: result.loadedBook?.title || book.title || t("untitledBook"),
      dir: result.exportDir,
      chapters: result.chapterCount,
      chunks: result.chunkCount
    }, { empty: false });
    renderCitations([]);
    setStatus("ready");
  } catch (error) {
    showError(error.message);
  } finally {
    button.textContent = originalLabel;
    setBusy(false);
  }
}

function setLanguage(language) {
  const nextLanguage = translations[language] ? language : DEFAULT_LANGUAGE;
  if (state.language === nextLanguage) return;
  state.language = nextLanguage;
  saveLanguage(nextLanguage);
  applyLanguage();
}

function applyLanguage() {
  document.documentElement.lang = state.language === "zh" ? "zh-CN" : "en";
  document.title = t("pageTitle");

  for (const node of document.querySelectorAll("[data-i18n]")) {
    node.textContent = t(node.dataset.i18n);
  }
  for (const node of document.querySelectorAll("[data-i18n-placeholder]")) {
    node.setAttribute("placeholder", t(node.dataset.i18nPlaceholder));
  }
  for (const node of document.querySelectorAll("[data-i18n-aria-label]")) {
    node.setAttribute("aria-label", t(node.dataset.i18nAriaLabel));
  }

  for (const button of elements.languageButtons) {
    const active = button.dataset.language === state.language;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
  }

  if (!state.book) {
    elements.title.textContent = t("loading");
  }
  renderAnswer();
  renderEvidenceQuality();
  renderChapters();
  renderCitations(state.citations, { touched: false });
  renderSessions();
  renderLibraryResults();
  if (!elements.status.classList.contains("error")) {
    setStatus(state.statusKey);
  }
}

function setAnswerMessage(key, args = {}, { empty = false } = {}) {
  state.answer = {
    key,
    args,
    text: "",
    empty
  };
  renderAnswer();
}

function setAnswerText(text, { empty = false } = {}) {
  state.answer = {
    key: "",
    args: {},
    text,
    empty
  };
  renderAnswer();
}

function renderAnswer() {
  const value = state.answer.key ? t(state.answer.key, state.answer.args) : state.answer.text;
  elements.answer.textContent = value;
  elements.answer.classList.toggle("empty", state.answer.empty);
}

function formatIndex(value) {
  return Number.isInteger(value) ? value : "-";
}

function setBusy(isBusy, label = "ready") {
  state.asking = isBusy;
  for (const button of document.querySelectorAll("button:not([data-language])")) {
    if (isBusy) {
      button.dataset.wasDisabled = String(button.disabled);
      button.disabled = true;
    } else {
      button.disabled = button.dataset.wasDisabled === "true";
      delete button.dataset.wasDisabled;
    }
  }
  if (isBusy) {
    setStatus(label);
  }
}

function setStatus(key) {
  state.statusKey = key;
  elements.status.textContent = t(key);
}

function showError(message) {
  state.statusKey = "statusError";
  elements.status.textContent = t("statusError");
  elements.status.classList.add("error");
  setAnswerText(message, { empty: false });
}

function clearError() {
  elements.status.classList.remove("error");
}

function evidenceLabel(quality) {
  if (quality === "strong") return t("evidenceStrong");
  if (quality === "partial") return t("evidencePartial");
  if (quality === "insufficient") return t("evidenceInsufficient");
  return t("evidenceUnknown");
}

function formatWarning(warning) {
  const value = String(warning || "");
  if (value.includes("AI_API_KEY")) return t("warningMissingApiKey");
  return value;
}

function t(key, args = {}) {
  const template = translations[state.language]?.[key] ?? translations[DEFAULT_LANGUAGE][key] ?? key;
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (_match, name) => String(args[name] ?? ""));
}

function readSavedLanguage() {
  try {
    const saved = localStorage.getItem(LANGUAGE_KEY);
    return translations[saved] ? saved : DEFAULT_LANGUAGE;
  } catch {
    return DEFAULT_LANGUAGE;
  }
}

function saveLanguage(language) {
  try {
    localStorage.setItem(LANGUAGE_KEY, language);
  } catch {
    // Ignore storage failures; the UI still switches for the current page.
  }
}
