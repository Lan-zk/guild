# Agent Surfaces and Reference Lineage

These are candidate locations across clients. Verify discovery, overrides, and active configuration for the installed host. A source directory can contain many skills without any being installed.

For context accounting, check the host's visible skill list and diagnostics. [Codex CLI](https://learn.chatgpt.com/docs/build-skills) can omit descriptions entirely. [Claude Code](https://code.claude.com/docs/en/skills) can drop descriptions to fit its budget and reports listing size in `/context`. File totals across hosts or projects do not establish what a session loaded.

## Cross-Client Surfaces

| Client | Project Rules | Global Rules | Project Skills | Global Skills | Config / Hooks / MCP |
| --- | --- | --- | --- | --- | --- |
| **Claude Code** | `CLAUDE.md`, `CLAUDE.local.md`, `.claude/rules/*.md` | `~/.claude/CLAUDE.md`, `~/.claude/rules/*.md` | `.claude/skills/` | `~/.claude/skills/` | `.claude/settings.json`, `.claude/settings.local.json`, `~/.claude/settings.json`, `.mcp.json` |
| **Codex** | `AGENTS.md`, `AGENTS.override.md` | `~/.codex/AGENTS.md`, `~/.codex/AGENTS.override.md` | `.agents/skills/`, `.codex/skills/` | `~/.agents/skills/`, `~/.codex/skills/` | `~/.codex/config.toml`, `.codex/config.toml` |
| **Cursor** | `.cursorrules`, `.cursor/rules/*.{md,mdc}`, `AGENTS.md` | User rules (UI) | `.agents/skills/`, `.cursor/skills/` | `~/.cursor/skills/` | `.cursor/mcp.json`, `~/.cursor/mcp.json` |
| **Gemini CLI** | `GEMINI.md`, `AGENTS.md` | `~/.gemini/GEMINI.md` | `.agents/skills/`, `.gemini/skills/` | `~/.gemini/skills/` | `.gemini/settings.json`, `~/.gemini/settings.json` |
| **OpenCode** | `AGENTS.md` | `~/.config/opencode/AGENTS.md` | `.agents/skills/` | `~/.config/opencode/skills/` | `opencode.json`, `~/.config/opencode/opencode.json` |
| **Pi** | `AGENTS.md` | `~/.pi/agent/AGENTS.md` | `.agents/skills/` | `~/.agents/skills/` | `~/.pi/agent/settings.json` |
| **DSH** | `AGENTS.md` | `~/.dsh/` | `.dsh/skills/`, `.agents/skills/` | `~/.dsh/skills/`, `~/.agents/skills/` | — |
| **GitHub Copilot** | `.github/copilot-instructions.md`, `.github/instructions/*.instructions.md` | — | `.agents/skills/` | `~/.copilot/skills/` | — |

### Non-Editable / Out-of-Repo Surfaces

Identify material gaps if these cannot be inspected within scope:
- Host UI custom instructions (Claude Desktop/Web, ChatGPT Custom Instructions, Cursor User Rules).
- Host-managed memory indexes (e.g., `~/.claude/projects/<project>/memory/MEMORY.md`, platform memory panels).
- Runtime environment variables (`ANTHROPIC_BASE_URL`, `OPENAI_BASE_URL`, proxy settings) and live MCP server health.

### Project Docs & Verifier Entrypoints

Common files coupled to agent rules:
- Docs: `README.md`, `README-*.md`, `CONTRIBUTING.md`, `ARCHITECTURE.md`, `GLOSSARY.md`, `docs/**/*.md`
- Verifiers: `package.json`, `pyproject.toml`, `Makefile`, `justfile`, `Cargo.toml`, `go.mod`, `.pre-commit-config.yaml`, `.github/workflows/*.{yml,yaml}`

## Primary Reference Lineage

- [Agent Skills specification](https://agentskills.io/specification) — portable `SKILL.md` format, frontmatter, and progressive disclosure.
- [OpenAI: Rethinking skills and prompts for newer models](https://developers.openai.com/blog/rethinking-skills-and-prompts-for-gpt-6-astra) — pruning weak-model workarounds, sharpening skill triggers, and replacing step recipes with goals/constraints.
- [Anthropic: Skill authoring best practices](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices) — matching specificity to fragility and loading details on demand.
- [Matt Pocock: Writing for agents](https://www.aihero.dev/) — always-loaded context budgets, front-loaded context pointers, and enforcing mechanical invariants with hooks/linters rather than markdown prose.
- [tw93/Waza: Health & Prune](https://github.com/tw93/Waza/blob/main/skills/health/SKILL.md) — layered agent config + AI maintainability auditing, change ledgers, and move-before-compress verification.
