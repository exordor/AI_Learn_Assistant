---
name: multi-agent-book-learning
description: Use when Codex studies an exported programming book package through AI_Learn_Assistant MCP retrieval, evidence checks, notes, and labs
---

# Multi-Agent Book Learning

## Overview

Use this skill to run a local, book-grounded learning session over an exported
programming book package. Codex is the learner, reasoning agent, coder, and
tester. AI_Learn_Assistant is the local tool/context layer: it retrieves source
chunks, assesses evidence quality, and stores sessions, notes, and labs.

Claude Code is not the default learning runner. Any Claude Code handoff is
legacy/optional and must be initiated separately by the user.

## When to Use

- A user wants to learn from an exported book package.
- The source material is already exported as `manifest.json`, `chunks.jsonl`,
  Markdown chapters, and assets.
- Codex should answer with book-first citations and optional supplemental
  knowledge.

Do not use this skill to export new website content, inspect website internals,
or automate external agents without the user asking for that.

## Hard Boundaries

- Do not read or inspect the website source code.
- Do not use this skill to discover or export additional website content.
- The exporter remains a pure export tool and must not summarize, classify, or
  infer meaning from website content.
- Use only user-authorized exported book packages.
- Retrieve selected chunks before making book-derived claims.
- Book-derived claims must follow a book-first policy and cite chunk IDs.
- General model knowledge must be marked as supplemental.
- Keep exported package files read-only.

## MCP Tool Flow

1. Start or use the AI_Learn_Assistant MCP server:
   `npm run mcp -- --book <exported-book-dir> --studies-dir studies`.
2. Call `book_info` to confirm the active package.
3. Call `search_chunks` for the user question or learning target.
4. Call `get_chunk` or `get_chapter` when more source context is needed.
5. Call `assess_evidence` before making book-derived claims.
6. Use `create_study_session`, `create_lab_workspace`,
   `record_learning_note`, and `list_sessions` to persist local study work.

Do not look for an `answer_question` tool. Codex should reason and answer using
the returned chunks.

## Evidence Quality Gate

Label retrieval before answering: `strong / partial / insufficient`.

- `strong`: selected chunks cover the question well enough for a book-grounded
  answer.
- `partial`: answer only the supported part and say what is missing.
- `insufficient`: do not stretch weak chunks; use Supplemental for general
  programming knowledge.

Prefer chunks with body token matches over chunks that only match a chapter
title.

## Learning Loop

1. Choose one narrow learning target.
2. Retrieve relevant chunks with the MCP tools, `/api/chunks?query=...`, or the
   local `search` command.
3. Assess evidence quality.
4. Answer in a book-first structure:
   - `Book-grounded answer`
   - `Practice or lab`
   - `Review`
   - `Supplemental`
5. For coding practice, create a lab workspace under `labs/`, write or update
   tests before implementation, and run the relevant project checks.
6. Record durable notes with `record_learning_note`.

## Output Contract

Every learning response should include:

- Book-grounded answer with chunk IDs such as `[C1]` or stable chunk IDs.
- Practice task or lab plan when useful, with learning objective, task prompt,
  constraints, expected output, acceptance checks, and review rubric.
- Supplemental section, even when it says no supplemental material was needed.

## Prompt Templates

Use `references/prompt-templates.md` for Codex MCP session prompts and optional
legacy handoff templates.
