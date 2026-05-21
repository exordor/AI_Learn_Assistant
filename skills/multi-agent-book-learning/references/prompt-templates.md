# Multi-Agent Book Learning Prompt Templates

## Inputs

Use only a user-authorized exported book package:

- `manifest.json`
- `chunks.jsonl`
- `chapters/*.md`
- `assets/`

Do not send the whole package to a model. Send selected chunks with source
metadata.

## Codex Session Template

```text
Use the multi-agent-book-learning skill.

Book package:
<exported-book-dir>

Learning target:
<one narrow topic or question>

Rules:
- Retrieve selected chunks first.
- Keep book-derived claims book-first and cite chunks.
- Mark model knowledge as Supplemental.
- If creating a coding exercise, use test-first implementation.
```

## CLI Command Library

```bash
# Serve the local Web App. Legacy form still works without "serve".
npm run learn -- serve --book <exported-book-dir> --port 5179
npm run learn -- --book <exported-book-dir> --port 5179

# Search selected chunks.
npm run learn -- search --book <exported-book-dir> --query "agent tool use" --limit 6
npm --silent run learn -- search --book <exported-book-dir> --query "agent tool use" --json
curl "http://127.0.0.1:5179/api/chunks?query=<query>"

# Build or run a Claude Code handoff.
npm run learn -- handoff --book <exported-book-dir> --question "How do tools work?" --goal "Understand tool use" --dry-run
npm run learn -- handoff --book <exported-book-dir> --question "How do tools work?" --json

# Generate practice and review prompts.
npm run learn -- practice --book <exported-book-dir> --topic "tool use" --dry-run
npm run learn -- review --book <exported-book-dir> --question "Review my tool-use answer" --attempt-file attempt.md --dry-run

# Codex can consume the generated context manually.
codex exec "Use the multi-agent-book-learning skill with the selected chunks and produce the final synthesis."
```

## Claude Code Handoff Packet

```text
You are the second learning coach in a multi-agent programming book study
session.

Model policy:
- Use glm-5v-turbo when your Claude Code environment requires an explicit model.

Goal:
<learning target>

Question:
<user question>

Book context:
[C1] chapter="<title>"; chapter_index=<n>; chunk_index=<n>
<short selected chunk text>

[C2] chapter="<title>"; chapter_index=<n>; chunk_index=<n>
<short selected chunk text>

Tasks:
1. Explain the topic using only the provided book context for book-derived
   claims, and cite those claims with [C#].
2. Identify likely misconceptions or missing prerequisites.
3. Propose one focused practice task with learning objective, task prompt,
   constraints, expected output, acceptance checks, and review rubric.
4. Give review criteria for the practice task.
5. Put any general programming knowledge under "Supplemental".

Output format:
- Book-grounded explanation
- Misconceptions
- Practice task
- Review criteria
- Supplemental
```

Manual command template:

```bash
claude -p --model glm-5v-turbo --output-format json <<'PROMPT'
<paste the Claude Code handoff packet>
PROMPT
```

If the installed Claude Code CLI does not accept `--model`, keep the same prompt
and use the user's configured model environment instead.

## Codex Final Synthesis Template

```text
Combine:
- User question
- Selected chunk citations
- Local learning server results
- Claude Code feedback

Final answer:
## Book-grounded answer
Use citations like [C1] for every book-derived claim.

## Practice task
One small exercise. Include expected files or commands only when the user asks
to implement it.

## Review
List checks the learner can use to decide whether they understood the topic.

## Supplemental
Clearly label anything not supported by selected chunks.
```
