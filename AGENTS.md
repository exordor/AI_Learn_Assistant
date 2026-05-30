# AGENTS.md

## Project

This repository is for building an offline book-content exporter that works with
the user's book-learning website at `http://127.0.0.1:8081`.

The exporter project must be developed independently from the website source
code. Treat the website as an external, already-running product that can only be
observed through browser-visible behavior and public/local HTTP surfaces.

## Hard Boundaries

- Do not read, inspect, edit, patch, format, test, commit, or otherwise touch
  the website source code.
- Do not use process metadata to locate or inspect the website implementation
  after this file is in place.
- Do not modify the service running at `http://127.0.0.1:8081`.
- Do not depend on private implementation details of the website.
- Do not copy secrets, cookies, storage-state files, tokens, or authenticated
  data from the website project into this repository.
- Work only inside `/Users/jlw/code/AI_Learn_Assistant` unless the user
  explicitly authorizes another path.

Allowed interaction with the website:

- Open `http://127.0.0.1:8081` in a browser.
- Observe visible UI, text, navigation, and user workflows.
- Use browser automation against the visible page when needed.
- Use Playwright to analyze browser-visible website behavior, network/API
  behavior, and export mechanics when needed.
- Make HTTP requests only to documented or browser-discovered local/public
  endpoints when the user approves the intended purpose.
- Analyze browser/HTTP-accessible HTML, JavaScript bundles, and network requests
  to discover API endpoints, when the user explicitly permits it.

## Product Direction

This project is an offline exporter for AI-generated book content on the user's
website. It should produce files that are convenient for later AI-assisted
learning, but this project itself must not interpret, summarize, classify, or
otherwise recognize the website content.

Prefer non-invasive integration patterns:

- A standalone local exporter app that references the website URL.
- A sidecar browser panel or overlay controlled by this project.
- A local backend that stores export job state separately from the website.
- Optional browser-extension-style integration only if the user approves that
  direction later.

The first useful exporter version should focus on exporting one complete book
into an AI-first file package using an API-driven pipeline.

API-driven means:

- Prefer explicit API endpoints over browser DOM extraction.
- Discover endpoints only from user-provided documentation, user-provided
  examples, browser-observable network behavior, or browser/HTTP-accessible
  HTML and JavaScript bundles when explicitly permitted.
- Do not inspect website source code to find API contracts.
- Do not inspect local website source code.
- Do not analyze browser-accessible frontend bundles unless the user has
  explicitly permitted it.
- Use browser DOM only as a fallback for non-content workflow steps such as
  opening a page, confirming a URL, or detecting that authentication is needed.
- Playwright may be used to inspect browser-visible behavior, capture network
  evidence, validate API-driven export flows, and produce non-content
  verification artifacts.
- Keep API calls scoped to one user-approved book target.

The v1 primary output format is:

- Markdown chapter files.
- `manifest.json`.
- `chunks.jsonl`.

Allowed export outputs include:

- Raw or normalized chapter files.
- A table-of-contents file based on website navigation structure.
- A manifest with URLs, titles, order, timestamps, and file checksums.
- A chunk file for later AI/RAG ingestion, as long as chunking is mechanical and
  does not require semantic content recognition.
- Asset copies or references when they are visible and exportable.

Disallowed exporter behavior:

- Do not summarize book content.
- Do not generate quizzes, flashcards, study plans, notes, or explanations.
- Do not classify, tag, rank, translate, rewrite, or infer meaning from content.
- Do not run AI/model processing over exported content inside this project.
- Do not identify concepts, entities, topics, difficulty, intent, or learning
  outcomes from the book text.

## Learning Layer

The learning layer is a separate local application built on top of exported book
packages. It does not change the exporter boundary: the exporter remains a pure
export tool and must not perform content recognition.

Allowed learning-layer inputs:

- User-authorized exported book packages from this repository.
- `manifest.json`.
- `chunks.jsonl`.
- Markdown chapter files and copied assets inside the selected export package.

Allowed learning-layer behavior:

- Load a single exported book package.
- Expose local MCP tools that Codex can call for retrieval, source lookup,
  evidence assessment, and study-workspace persistence.
- Run local keyword retrieval over `chunks.jsonl`.
- Return selected chunks and evidence quality to Codex. Codex is responsible for
  reasoning, answering, coding, testing, and citing chunk IDs.
- Create local study sessions, notes, and lab workspaces under
  `studies/<book-id>/`.
- Serve a local dashboard and JSON API for package metadata, search results,
  evidence quality, citations, sessions, notes, and labs.

Disallowed learning-layer behavior:

- Do not read or inspect the website source code.
- Do not use the learning layer to export additional website content.
- Do not require an OpenAI API key for AI_Learn_Assistant.
- Do not make external model calls in the default learning flow.
- Do not transmit private exported content to a model unless the user has
  explicitly enabled a legacy/optional model path and initiated the request.

Learning command:

```bash
npm run mcp -- --book <book-dir> --studies-dir studies
npm run learn -- --book <book-dir> --export-dir ~/Documents/AI_Learn_Assistant/exports --port 5179
npm run learn -- context --book <book-dir> --query "agent tool use"
```

When a study workspace is created, AI_Learn_Assistant writes
`studies/<book-id>/AGENTS.md`. That file instructs Codex to call learning tools
before making book-derived claims, cite chunk IDs, write labs under `labs/`, and
keep exported package files read-only.

Repository skill drafts:

- `skills/multi-agent-book-learning` contains the local Codex learning skill
  draft for using AI_Learn_Assistant MCP tools over exported packages. Claude
  Code references are legacy/optional only.

## Library Discovery Layer

The library discovery layer is separate from the exporter. It may search the
running website through browser-visible/public local APIs and summarize search
metadata for user-initiated discovery.

Allowed discovery-layer inputs:

- Website search results from browser-visible APIs such as `/api/v2/search`.
- Book metadata fields such as title, authors, publisher, description, topics,
  ratings, page counts, URLs, covers, and identifiers.
- Table-of-contents headings fetched from metadata-provided TOC URLs.

Disallowed discovery-layer behavior:

- Do not read website source code.
- Do not fetch chapter body text for discovery summaries or recommendations.
- Do not automatically export a search result unless the user explicitly asks.
- Do not send book body text to a model for search summary or recommendation.

## Engineering Rules

- Keep this project self-contained.
- Prefer small, testable modules with clear boundaries.
- Do not introduce a framework until the implementation plan needs one.
- Follow existing files and conventions in this repository as they appear.
- Add or update tests when behavior changes.
- Keep generated data, logs, caches, and local secrets out of git.
- Document public commands, configuration, and user-facing behavior as they are
  added.

## Documentation Lookup

Use the `ctx7` CLI to fetch current documentation whenever the user asks about a
library, framework, SDK, API, CLI tool, or cloud service. This includes API
syntax, configuration, version migration, library-specific debugging, setup
instructions, and CLI tool usage.

Do not use `ctx7` for refactoring, writing scripts from scratch, debugging
business logic, code review, or general programming concepts.

Workflow:

1. Resolve the library:

   ```bash
   npx ctx7@latest library <name> "<user's question>"
   ```

2. Pick the best match by exact name, description relevance, snippet count,
   source reputation, and benchmark score.

3. Fetch docs:

   ```bash
   npx ctx7@latest docs <libraryId> "<user's question>"
   ```

4. Answer using the fetched documentation.

Rules:

- Call `library` first unless the user provides a valid `/org/project` ID.
- Use the user's full question as the query.
- Do not run more than three `ctx7` commands per question.
- Do not include sensitive information in queries.
- For version-specific docs, use the versioned ID from `library` output.
- If a quota error occurs, tell the user and suggest `npx ctx7@latest login` or
  setting `CONTEXT7_API_KEY`.

## Browser And Playwright Work

When inspecting the running website, use browser-visible behavior as the source
of truth. Do not infer behavior from hidden source files.

Playwright is allowed for analysis of the running website, including:

- Navigating the user-approved book target.
- Capturing snapshots or screenshots for workflow verification.
- Observing network requests and API responses.
- Testing export flow mechanics and resumability.

Playwright must not be used to:

- Read or modify local website source code.
- Circumvent authentication or authorization.
- Perform content recognition, summarization, tagging, or inference.
- Export beyond the user-approved book target without a new approval.

Before proposing an exporter workflow, capture what the user can actually see:

- Main navigation and current page type.
- Search and content discovery flows.
- Book table-of-contents and chapter navigation surfaces.
- Existing layout constraints that would affect an exporter panel or workflow.

## Security And Privacy

- Treat all authenticated website content as private user data.
- Do not log sensitive page content unless the user asks for an artifact that
  requires it.
- Do not transmit private content to third-party services without explicit user
  approval.
- Keep any local credentials in ignored env files.
- Prefer local-first storage for export jobs, manifests, logs, and generated
  file packages.

## Current Operating Assumption

The website is running at `http://127.0.0.1:8081`, but its source code is
off-limits. This repository owns only the offline exporter and any separate
supporting service, UI, tests, and documentation needed for that exporter.

## Test Target

Use this book URL as the first export test target:

```text
http://127.0.0.1:8081/library/view/building-applications-with/9781098176495/
```

Use the target only to validate export mechanics:

- Discover or configure book-level API endpoints and chapter URLs.
- Export one complete book package.
- Verify file counts, URL coverage, ordering, checksums, and resumability.
- Verify that the exporter does not touch website source code.
- Verify that the exporter does not perform content recognition.

Do not treat this target as permission to summarize, classify, explain, or infer
meaning from the book content.
