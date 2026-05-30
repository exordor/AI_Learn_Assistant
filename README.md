# AI Learn Assistant Exporter

AI Learn Assistant exports a user-approved technical book from the local learning website into an offline, Agent-readable book package. The exporter is source-faithful: it converts and chunks visible/API-provided source content mechanically and does not summarize, translate, classify, infer concepts, generate quizzes, create notes, or call models.

The learning layer is a local context server for Codex. Codex is the learner and
reasoning agent; AI Learn Assistant only provides retrieval, evidence
assessment, and study-workspace storage over exported book packages.

## Commands

```bash
npm test
npm run export:book -- --url http://127.0.0.1:8081/library/view/building-applications-with/9781098176495/
npm run mcp -- --book <book-dir> --studies-dir studies
npm run learn -- --book <book-dir> --export-dir ~/Documents/AI_Learn_Assistant/exports --port 5179
npm run learn -- context --book <book-dir> --query "agent tool use"
```

## Agent Book Package v0.2

New exports use package schema v2 and write this canonical layout:

```text
README.md
AGENTS.md
llms.txt
manifest.json
book.md
content/chapters/
content/chunks.jsonl
assets/
retrieval/manifest.jsonl
retrieval/search-config.json
eval/retrieval-questions.jsonl
```

The exporter also keeps v1-compatible files where practical:

```text
book.md
manifest.json
chunks.jsonl
chapters/
assets/
```

## Chunk Schema

`content/chunks.jsonl` contains one JSON object per source chunk. Chunks include stable mechanical metadata such as `id`, `kind`, `book_id`, `book_ourn`, chapter and section fields, `char_start`, `char_end`, `sha256`, raw `text`, `retrieval_text`, `structural_tags`, `has_code`, `has_image`, and `asset_refs`.

`retrieval_text` is mechanical context only:

```text
Book: <title>
Chapter: <chapter title>
Section: <section path>
<chunk text>
```

## Section-Aware Chunking

The v2 chunker parses Markdown headings into a section hierarchy, preserves `section_path`, splits by Markdown blocks, and uses character fallback only after structural boundaries. Fenced code blocks and Markdown tables are atomic and are not split. Image blocks stay with likely captions when possible.

## Codex Learning Context Layer

The learning layer is separate from the exporter. It loads an exported package,
retrieves local chunks, assesses evidence quality, and stores sessions, notes,
and lab workspaces under `studies/<book-id>/`.

Default flow:

1. Start the MCP server with `npm run mcp -- --book <book-dir>`.
2. Configure Codex to call the local MCP tools.
3. Codex calls `search_chunks`, `get_chunk`, `get_chapter`, and
   `assess_evidence` before making book-derived claims.
4. Codex cites chunk IDs in its own answer.
5. Codex writes practice or experiments under labs created by
   `create_lab_workspace`, and records notes with `record_learning_note`.

MCP tools:

- `book_info`
- `search_chunks`
- `get_chunk`
- `get_chapter`
- `assess_evidence`
- `create_study_session`
- `create_lab_workspace`
- `record_learning_note`
- `list_sessions`

Evidence quality:

- `strong`: Codex can answer with chunk citations.
- `partial`: Codex should answer only supported parts and state missing evidence.
- `insufficient`: Codex should not pretend the book answered; supplemental
  knowledge must be labeled.

The Web UI served by `npm run learn -- serve --book <book-dir>` is a dashboard
for package metadata, chunk search, evidence quality, citations, sessions,
notes, and labs. It is not the default answer generator.

`/api/ask` and `OpenAICompatibleChatClient` are legacy optional mode only. They
are disabled by default and are not required for the exporter, MCP server, CLI,
or dashboard. AI Learn Assistant does not require an OpenAI API key.
