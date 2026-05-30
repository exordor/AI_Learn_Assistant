# Codex Study Workspace

This template is copied to `studies/<book-id>/AGENTS.md` when
AI_Learn_Assistant creates a local study workspace.

Codex is the learner and reasoning agent. AI_Learn_Assistant is only the local
retrieval, evidence, and storage tool layer.

## Required Flow

- Before making book-derived claims, call the AI_Learn_Assistant MCP tools to
  retrieve evidence: `book_info`, `search_chunks`, `get_chunk`, `get_chapter`,
  and `assess_evidence`.
- Cite source chunk IDs for book-derived claims. If evidence is partial or
  insufficient, state the limitation before adding supplemental knowledge.
- Write experiments, code, and scratch work under `labs/`.
- Store study notes through `record_learning_note` or under `notes/`.
- Keep exported package files read-only.

## Boundaries

- Do not export additional website content from this workspace.
- Do not read or inspect website source code.
- Do not ask AI_Learn_Assistant to summarize, translate, classify, tag, or infer
  concepts from the book. Codex may reason over retrieved chunks after evidence
  has been selected.
- Do not transmit private book content to external services unless the user
  explicitly initiates that action.
