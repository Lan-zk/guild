<p align="center">
  <img src="docs/logo/logo.svg" alt="Guild logo" width="160">
</p>

# Guild

[![Agent Skills](https://img.shields.io/badge/format-Agent%20Skills-blueviolet)](https://agentskills.io)
[![Claude Code](https://img.shields.io/badge/Claude%20Code-plugin-d97757)](https://docs.claude.com/en/docs/claude-code)
[![npx skills](https://img.shields.io/badge/npx-skills-black)](https://skills.sh)

**English** · [简体中文](README-zh.md)

A growing guild of [Agent Skills](https://agentskills.io) — reusable capabilities that teach coding agents how to perform specialized tasks in a repeatable way.

Skills in this repository target [Claude Code](https://docs.claude.com/en/docs/claude-code) first and follow the portable `SKILL.md` format, so they also work with other coding agents that read that format — Codex, Pi, [DSH (DeepSeek Harness)](https://github.com/deepseek-ai/deepseek-harness), Cursor, Gemini CLI, OpenCode, and more.

## How skills work

**Design principle** — Give the model what it needs to do better, and leave it free to find the best way. Each skill supplies knowledge, tools, or constraints that improve the result while leaving room for judgment.

Each skill is a self-contained folder with a `SKILL.md` file and optional resources. Hosts differ in what they show before loading a skill. [Claude Code](https://code.claude.com/docs/en/skills) lists names and descriptions within a budget. [Codex CLI](https://learn.chatgpt.com/docs/build-skills) defaults to names and locations from 0.176.0 onward. If automatic selection misses a skill, invoke it by name.

## Install

### Claude Code (plugin marketplace)

```
/plugin marketplace add Lan-zk/guild
/plugin install guild@guild
```

All skills arrive as a single plugin and update together. You can also browse with `/plugin` → `Browse and install plugins` → `guild`.

### Any agent (skills CLI)

```bash
# Pick skills and target agents interactively
npx skills add Lan-zk/guild

# Or install one skill into specific agents
npx skills add Lan-zk/guild --skill <skill-name> -a codex -a pi
```

### Manual

Copy a skill folder into the directory your agent reads. Most agents share the `.agents/skills/` convention, either per project or per user:

| Agent | Project | User |
| ----- | ------- | ---- |
| Claude Code | `.claude/skills/` | `~/.claude/skills/` |
| Codex | `.agents/skills/` | `~/.agents/skills/` |
| Pi | `.agents/skills/` | `~/.agents/skills/` |
| DSH (DeepSeek Harness) | `.dsh/skills/`, `.agents/skills/` | `~/.dsh/skills/`, `~/.agents/skills/` |
| Cursor | `.agents/skills/` | `~/.cursor/skills/` |
| Gemini CLI | `.agents/skills/` | `~/.gemini/skills/` |
| OpenCode | `.agents/skills/` | `~/.config/opencode/skills/` |
| GitHub Copilot | `.agents/skills/` | `~/.copilot/skills/` |

```bash
# Shared convention (Codex, Pi, DSH, Cursor, Gemini CLI, OpenCode, ...)
cp -r skills/<skill-name> .agents/skills/      # this project
cp -r skills/<skill-name> ~/.agents/skills/    # all projects

# Claude Code
cp -r skills/<skill-name> .claude/skills/
cp -r skills/<skill-name> ~/.claude/skills/
```

> DSH scans only one level deep (`<root>/<name>/SKILL.md`) and prefers `.dsh/skills/` over `.agents/skills/` when both exist.

## Available skills

Skills live in [`skills/`](skills).

| Skill | Description |
| ----- | ----------- |
| [checkup](skills/checkup/SKILL.md) | Audits or maintains agent rules, skills, memory, hooks, MCP, docs, and verifiers within the requested scope. Separates file sizes from runtime context usage. |
| [first-look](skills/first-look/SKILL.md) | Uses an isolated agent to try an app as a newcomer, then checks its observations against the UI and distinguishes verified issues from hypotheses about users. |
| [get-me](skills/get-me/SKILL.md) | When asked, explains the problem and desired outcome in its own words and waits for confirmation. Otherwise asks only about unresolved choices that would change the result. |
| [mentor](skills/mentor/SKILL.md) | Helps developers see overlooked assumptions and decide what to pursue next through candid feedback, relevant examples, and focused questions. |
| [pinpoint](skills/pinpoint/SKILL.md) | Traces observed failures and regressions to evidence-backed causes, distinguishing alternatives that would change the diagnosis or fix. |
| [proto-ui](skills/proto-ui/SKILL.md) | Builds an offline HTML prototype with interactive screens, expandable connector-line annotations, and optional walkthroughs that follow actual product outcomes. |
| [reflect](skills/reflect/SKILL.md) | Reviews a conversation for lasting lessons and recommends specific, verifiable changes to skills, project guidance, personal settings, or automated checks. |
| [sharpen](skills/sharpen/SKILL.md) | Rewrites a prompt with better evidence, methods, and success criteria while preserving the original scope and constraints. |
| [skills-design](skills/skills-design/SKILL.md) | Designs and reviews skills by weighing the value and cost of constraints and comparing task outcomes with and without guidance. |
| [sniff](skills/sniff/SKILL.md) | Performs a quick, read-only static review of specified code or uncommitted changes and reports actionable defects with credible triggers and consequences. |

## Repository layout

```
guild/
├── .claude-plugin/
│   ├── marketplace.json   # Claude Code plugin marketplace manifest
│   └── plugin.json        # Plugin metadata
├── skills/                # One directory per skill
│   └── <skill-name>/
│       ├── SKILL.md       # Required: frontmatter + instructions
│       ├── scripts/       # Optional: executable helpers
│       ├── references/    # Optional: docs loaded on demand
│       └── assets/        # Optional: templates and media
├── docs/
│   └── logo/              # Logo artwork (PNG and SVG)
├── AGENTS.md              # Rules for AI agents working in this repository
├── CLAUDE.md              # Claude Code entry point
├── LICENSE                # Apache License 2.0
├── NOTICE                 # Copyright attribution
├── README.md              # This file
└── README-zh.md           # Chinese translation
```

## Adding a skill

1. Create `skills/<kebab-case-name>/SKILL.md`:

   ```markdown
   ---
   name: <kebab-case-name>
   description: What it does and when to use it, in one or two sentences.
   ---

   Instructions the agent follows. Reference bundled files by relative path.
   ```

2. Name the directory and the frontmatter `name` identically, in kebab-case.
3. Keep the skill self-contained; put large reference material under `references/` so it is loaded only when needed.
4. Add a row to the skills table in **both** `README.md` and `README-zh.md` (see [`AGENTS.md`](AGENTS.md)).

## Contributing

Keep `README.md` and `README-zh.md` content-equivalent. If you work with an AI agent, [`AGENTS.md`](AGENTS.md) makes it update the docs for you.

## License

Licensed under the [Apache License 2.0](LICENSE). Copyright 2026 Lan-zk.
