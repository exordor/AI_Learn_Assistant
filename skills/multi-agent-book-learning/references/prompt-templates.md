# Multi-Agent Book Learning Prompt Templates

## Inputs

Use only a user-authorized exported book package:

- `manifest.json`
- `chunks.jsonl`
- `chapters/*.md`
- `assets/`

Do not send the whole package to a model. Retrieve selected chunks with local
tools and cite chunk IDs for book-derived claims.

## Codex MCP Session Template

```text
Use the multi-agent-book-learning skill.

Book package:
<exported-book-dir>

Learning target:
<one narrow topic or question>

Rules:
- Call AI_Learn_Assistant MCP tools before making book-derived claims.
- Use book_info, search_chunks, get_chunk/get_chapter, and assess_evidence.
- Keep book-derived claims book-first and cite chunk IDs.
- Mark model knowledge as Supplemental.
- If creating a coding exercise, create a lab under labs/ and use test-first implementation.
```

## CLI Command Library

```bash
# Start the MCP server that Codex can call.
npm run mcp -- --book <exported-book-dir> --studies-dir studies

# Serve the local dashboard. Legacy form still works without "serve".
npm run learn -- serve --book <exported-book-dir> --port 5179
npm run learn -- --book <exported-book-dir> --port 5179

# Search selected chunks locally.
npm run learn -- search --book <exported-book-dir> --query "agent tool use" --limit 6
npm --silent run learn -- search --book <exported-book-dir> --query "agent tool use" --json
curl "http://127.0.0.1:5179/api/chunks?query=<query>"

# Create local Codex context and study workspace files.
npm run learn -- context --book <exported-book-dir> --query "agent tool use" --goal "Understand tool use"
npm run learn -- session --book <exported-book-dir> --title "Tool study" --goal "Understand tool use"
npm run learn -- lab --book <exported-book-dir> --title "Tool lab" --session-id <session-id>
npm run learn -- note --book <exported-book-dir> --title "Tool note" --body "..." --chunk-id <chunk-id>
npm run learn -- sessions --book <exported-book-dir> --json

# Legacy compatibility: these now create local context only.
npm run learn -- handoff --book <exported-book-dir> --question "How do tools work?"
npm run learn -- practice --book <exported-book-dir> --topic "tool use"
npm run learn -- review --book <exported-book-dir> --question "Review my tool-use answer" --attempt-file attempt.md
```

## Codex Final Synthesis Template

```text
Combine:
- User question
- Selected chunk citations from AI_Learn_Assistant
- Evidence quality from assess_evidence
- Any user/Codex-authored notes or lab files

Final answer:
## Book-grounded answer
Use citations like [C1] or stable chunk IDs for every book-derived claim.

## Practice or lab
One small exercise when useful. Put files under labs/.

## Review
List checks the learner can use to decide whether they understood the topic.

## Supplemental
Clearly label anything not supported by selected chunks.
```

## Optional Legacy Handoff

Claude Code is not the default runner. If the user explicitly asks for an
external second pass, provide only a small handoff packet made from selected
chunks, never the whole book package, and keep citations intact.
