---
name: checkup
description: Audit, prune, and maintain agent setups — rules, skills, memory, hooks, MCP, docs, and verifiers. Use when cleaning up instructions, migrating models, trimming always-loaded context, or checking rule-doc-verifier drift. Not for app code review or single-skill design.
---

Audit the full stack that shapes agent behavior — instructions, skills, runtime guardrails, engineering docs, and automated verifiers — and slim or realign it without losing real constraints.

## Posture and Scope

- **Read-only until confirmed.** Complete inventory, diagnosis, and a change ledger first. Apply edits only after the user confirms the ledger, even when the request asks to clean up immediately.
- **Scope explicitly.** Default to the current repository. Include user-level (`--global`) rules, skills, configs, and memory when asked to audit personal/global setup or cross-project rules.
- **Track coverage gaps.** Distinguish inspected surfaces from uninspected or unavailable ones (for example, UI-only custom instructions, platform memory, or unprobed live MCP servers). Never report missing data as healthy.

## 1. Inventory (read-only)

Run the cross-platform inventory script against the repository root (pass `--global` to include user-level surfaces, `--json` for structured output):

```bash
python3 <skill-dir>/scripts/inventory.py .
```

If Python 3 is unavailable, inspect the same surfaces manually with read-only file and search tools.

Separate what is discovered into three tiers:
1. **Always-loaded context** (paid on every turn): active root/global rules, path-scoped rules that match broad globs, all skill frontmatter descriptions, and memory index files.
2. **On-demand context**: skill bodies, `references/`, and docs reached via pointers.
3. **Executable & verification surfaces**: permissions, hooks, MCP configs, runtime/model parameters, test/lint/CI entrypoints, and engineering docs.

List non-editable surfaces (UI custom instructions, host-managed memory) separately so the user knows they exist and can review them manually.

## 2. Full-Stack Diagnosis

Consult [`references/diagnosis.md`](references/diagnosis.md) for the diagnostic criteria and layer-placement rules, and [`references/surfaces.md`](references/surfaces.md) when resolving client-specific paths or precedence.

Diagnose across four coupled layers:
- **Instruction quality & model migration**: Flag rules written as workarounds for weaker models — no-op defaults, mandatory pre-read rituals, over-braking stops, step-by-step recipes, stale model/mode parameters, emotional/shouting phrasing, duplicates/conflicts, and environment caches that go stale.
- **Context budget & layer placement**: Place each surviving rule in the lowest-cost layer that triggers reliably (global rules, project guide, skill + `references/`, script, or hook/verifier). Keep one canonical source per fact and replace inline walls with front-loaded conditional pointers.
- **Prose vs. mechanical guardrails**: Markdown guides judgment; zero-exception mechanical invariants (secrets, generated files, destructive commands, formatting/types) belong in permissions, hooks, linters, or CI.
- **Docs & verifier coupling**: Check that commands, file paths, and invariants claimed in rules and engineering docs match real build/test/lint/CI entrypoints. Flag unverified critical rules, stale docs, dead local links, parallel unlinked guides, and CI filters that skip guidance-only changes.

**Hard-preservation floor:** Never compress or drop security and credential boundaries, irreversible or external action gates (delete, payment, publish, privilege change, history rewrite), explicit user preferences, or real business invariants. Keep order of priority: constraint preserved > right layer > fewer words.

## 3. Report & Change Ledger

Present the findings concisely in the user's language:
1. **Context budget summary**: always-loaded bytes/lines/estimated tokens vs. on-demand volume (current project and global if inspected).
2. **Prioritized findings**: each naming the misaligned layer, concrete `file:line` or config evidence, and impact.
3. **Change Ledger**: one row per proposed change with `location`, `action` (`keep` | `fix` | `edit` | `move` | `delete` | `harden`), `destination` (for `move` or `harden`), and `reason`.
4. **Coverage gaps**: surfaces skipped, unparseable, or outside filesystem access.

Stop here and wait for the user to confirm or adjust the ledger before editing any file.

## 4. Apply & Verify (after confirmation only)

Apply only the confirmed ledger rows:
- **Move whole before compressing** so constraints are not lost during rewrites.
- **State precedence clearly** when merging overlapping rules: active user instructions override standing skill guidance on conflict.
- **Re-run** `python3 scripts/inventory.py` (or manual checks) after edits to verify reduced always-loaded budget, zero new broken local links, valid skill frontmatter, and intact safety boundaries. Run the repository's own verifiers or doc-sync checks when defined.
