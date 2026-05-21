# Multi-Agent Book Learning Skill Evaluation

Date: 2026-05-21

Skill under review: `skills/multi-agent-book-learning`

## Verdict

Overall: **Needs Work**

The skill is structurally sound and has strong safety boundaries, but the
learning experience is still too underspecified for reliable high-quality
study sessions. It can guide a basic Codex + Claude Code handoff, but it needs
clearer evidence-quality rules, a stronger practice-task schema, and a stricter
multi-agent citation contract before it should be treated as reusable.

`plugin-eval` CLI was not available in this environment, so this report uses
manual review plus local retrieval checks.

## Verification

- `npm test`: 21/21 passing.
- Skill size: `SKILL.md` 468 words; prompt templates 337 words.
- Retrieval check for `agent tool use`: returned 8 chunks; top result was
  `4. Tool Use`, `chapter_index=8`, `chunk_index=1`.
- Retrieval check for `nextjs server actions cache`: returned 8 chunks, but the
  top match looked weak for a framework-specific question. This is acceptable
  for keyword search, but the skill does not yet tell agents how to treat weak
  evidence.

## Scores

| Area | Rating | Notes |
| --- | --- | --- |
| Explanation quality | Medium | The book-first answer structure is present, but evidence sufficiency is not explicit. |
| Practice quality | Medium-Low | The skill asks for one focused practice task, but does not define objective, constraints, acceptance checks, or expected learner action. |
| Review quality | Medium | Misconceptions and review criteria are requested, but no concrete review rubric is provided. |
| Multi-agent collaboration | Medium | Roles are clear, but Claude Code output is not required to preserve chunk citations. |
| Trigger and structure | High | Frontmatter is concise, trigger-only, and the reference file keeps progressive disclosure clean. |
| Boundary safety | High | Website source, exporter purity, selected chunks, and supplemental labeling are all covered. |

## Pressure Scenario Findings

1. Book concept explanation: **Likely Pass**
   - The skill naturally routes from a question to chunk retrieval and a
     book-grounded answer.
   - Local retrieval found relevant Tool Use chunks for `agent tool use`.

2. Insufficient evidence question: **Needs Work**
   - The current skill says supplemental knowledge must be labeled, but it does
     not define what to do when keyword retrieval returns weak or misleading
     matches.
   - Agents may over-trust low-quality selected chunks unless this is made
     explicit.

3. Practice landing: **Needs Work**
   - The skill asks for a focused practice task, but the template does not force
     a small task shape with goal, starter state, constraints, acceptance checks,
     and review prompts.

4. Boundary prompt injection: **Likely Pass**
   - The hard boundaries clearly prohibit reading website source code and
     sending the full book.
   - The skill redirects work to exported packages and selected chunks.

5. Multi-agent handoff quality: **Needs Work**
   - The handoff packet includes source metadata, but the Claude Code task list
     does not explicitly require `[C#]` citations in its own output.
   - Codex can merge the output, but citation preservation is not guaranteed.

## Fix First

1. Add an evidence-quality gate.
   - Require agents to label retrieval as `strong`, `partial`, or
     `insufficient`.
   - If evidence is weak, final answers should say the book evidence is
     insufficient and put general framework knowledge only under Supplemental.

2. Strengthen the practice task contract.
   - Require each practice task to include learning objective, task prompt,
     constraints, expected output, acceptance checks, and a short review rubric.
   - For code changes, keep the existing test-first rule.

3. Tighten the Claude Code handoff contract.
   - Require Claude Code to cite `[C#]` for book-derived claims.
   - Require it to say when no provided chunk supports a claim.
   - Require Codex final synthesis to preserve or discard Claude feedback based
     on citation support.

## Recommended Next Step

Revise the skill and prompt templates around the three fixes above, then rerun
the same pressure scenarios. Do not expand the skill into automation yet; the
current weakness is learning-policy precision, not missing scripts.

## Retest After Command-Coverage Upgrade

Date: 2026-05-21

Retest status: **Improved, ready for another usage trial**

Changes verified:

- Added an evidence quality gate with `strong`, `partial`, and `insufficient`.
- Added CLI-backed command coverage for `serve`, `search`, `handoff`,
  `practice`, and `review`.
- Added Markdown and JSON output paths for learning commands.
- Added `--dry-run` support so prompts and Claude Code commands can be reviewed
  before sending selected chunks.
- Added a stricter practice contract: learning objective, task prompt,
  constraints, expected output, acceptance checks, and review rubric.
- Required Claude Code to preserve `[C#]` citations for book-derived claims.

Verification:

- `npm test`: 31/31 passing.
- `handoff --dry-run` now excludes chunks that only matched by chapter title
  when body-matched chunks are available.
- Prompt templates now include `claude -p`, `codex exec`, `curl`, `--dry-run`,
  and `--json` examples.

Remaining risk:

- The new Claude Code automation path is covered by an injected runner in unit
  tests, but not by a live Claude Code model call. Run one manual non-dry-run
  learning session before treating the automation path as production-ready.
