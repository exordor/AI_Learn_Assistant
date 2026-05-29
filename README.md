# AI Learn Assistant Exporter

AI Learn Assistant exports a user-approved technical book from the local learning website into an offline, Agent-readable book package. The exporter is source-faithful: it converts and chunks visible/API-provided source content mechanically and does not summarize, translate, classify, infer concepts, generate quizzes, create notes, or call models.

## Commands

```bash
npm test
npm run export:book -- --url http://127.0.0.1:8081/library/view/building-applications-with/9781098176495/
npm run learn -- --book <book-dir> --export-dir ~/Documents/AI_Learn_Assistant/exports --port 5179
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

## Learning Layer

The learning layer is separate from the exporter. It loads an exported package, retrieves local chunks, assesses evidence quality, and builds book-first prompts:

- `strong`: answer with citations.
- `partial`: answer supported parts and state missing evidence.
- `insufficient`: do not pretend the book answered; only provide labeled supplemental knowledge if useful.

Book-derived claims should cite chunk IDs. General knowledge must be labeled as supplemental.
