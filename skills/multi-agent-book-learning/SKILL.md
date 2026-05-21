---
name: multi-agent-book-learning
description: Use when using Codex and Claude Code to study an exported programming book package through book-grounded Q&A, practice tasks, and review
---

# Multi-Agent Book Learning

## Overview

Use this skill to run a local, book-grounded learning session over an exported
programming book package. Codex manages the local package, retrieval, coding
practice, and final synthesis. Claude Code provides an independent learning
coach pass for questions, exercises, critique, and review.

## When to Use

- A user wants to learn from an exported book package.
- A user wants Codex and Claude Code to collaborate on study, practice, or
  review.
- The source material is already exported as `manifest.json`, `chunks.jsonl`,
  Markdown chapters, and assets.

Do not use this skill to export new website content, inspect website internals,
or automate external agents without the user asking for that.

## Hard Boundaries

- Do not read or inspect the website source code.
- Do not use this skill to discover or export additional website content.
- The exporter remains a pure export tool and must not summarize, classify, or
  infer meaning from website content.
- Use only user-authorized exported book packages.
- Send selected chunks to models, not the full book package.
- Book-derived claims must follow a book-first policy and cite chapter/chunk
  sources.
- General model knowledge must be marked as supplemental.

## Evidence Quality Gate

Label retrieval before answering: `strong / partial / insufficient`.

- `strong`: selected chunks cover the question well enough for a book-grounded
  answer.
- `partial`: answer only the supported part and say what is missing.
- `insufficient`: do not stretch weak chunks; use Supplemental for general
  programming knowledge.

Prefer chunks with body token matches over chunks that only match a chapter title.

## Roles

Codex:

- Load the selected exported package.
- Retrieve relevant chunks through the learning server or local search module.
- Prepare a small handoff packet with the user question, learning goal, and
  selected chunks.
- Help the user implement coding practice with test-first discipline when the
  practice touches code.
- Produce the final answer, exercise, and review summary.

Claude Code:

- Read only the handoff packet provided by Codex or the user.
- Preserve `[C#]` citations for every book-derived claim.
- Challenge weak explanations and surface likely misconceptions.
- Propose one focused practice task and review criteria.
- Return concise feedback that Codex can merge into the final learning response.

## Learning Loop

1. Choose one narrow learning target.
2. Retrieve relevant chunks with `/api/chunks?query=...` or the local search
   module.
3. Build a handoff packet with chunk citation IDs, chapter titles, chapter
   indexes, chunk indexes, and short excerpts.
4. Run Claude Code manually using the template in
   `references/prompt-templates.md`.
5. Answer in a book-first structure:
   - `Book-grounded answer`
   - `Practice task`
   - `Review`
   - `Supplemental`
6. For coding practice, write or update tests before implementation and run the
   relevant project checks.

## Output Contract

Every learning response should include:

- Book-grounded answer with citations such as `[C1]`.
- Practice task with learning objective, task prompt, constraints, expected
  output, acceptance checks, and review rubric.
- Supplemental section, even when it says no supplemental material was needed.

## Prompt Templates

Use `references/prompt-templates.md` for Codex and Claude Code prompts. The
Claude Code templates default to `glm-5v-turbo`.
