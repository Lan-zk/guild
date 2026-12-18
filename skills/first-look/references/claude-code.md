# Claude Code isolation recipe

Use when the host is Claude Code and the `claude` CLI is available. Requires an existing Claude Code login; `--bare` still reuses it.

```bash
cd <tempdir>
claude --bare -p "<brief>" \
  --disable-slash-commands \
  --system-prompt "<observer role and protocol>"
```

Add only what the run needs:

- **MCP operation tool:** `--mcp-config <tempdir>/mcp.json --strict-mcp-config`. Under `--strict-mcp-config`, only the servers in that file load; do not copy the project's full MCP config.
- **CLI operation tool:** it must be on the process `PATH` and reachable through Bash. Nothing extra is needed, and the empty working directory keeps project files out of reach.
- **Permissions:** grant the tool calls the run needs with the host's usual flags (for example `--permission-mode` or `--allowedTools`), or use `--dangerously-skip-permissions` in a disposable environment.

What `--bare` does: skips `CLAUDE.md` and memory files, skills, hooks, subagent discovery, and automatic MCP discovery; it still reads settings and permission rules. Run from the empty temporary directory and do **not** pass the project directory with `--add-dir` — that loads skills from the added directory.

Verify with a cheap dry run asking the agent to list any project instructions, skills, or files it can see before trusting a real run.

**Degraded fallback:** a subagent started inside the main session is context-fresh but inherits `CLAUDE.md`/`AGENTS.md`, MCP tools, and the project working directory. If you use it, say so in the brief and record the isolation gap in your analysis.
