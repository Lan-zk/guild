# Antigravity CLI (agy) isolation recipe

Use when the host has Google Antigravity's `agy` CLI. Verified against local `agy 1.0.3`; newer versions add flags (see `agy -p --help` on the installed version). Headless mode needs a prior interactive `agy` login.

```bash
cd <tempdir>
agy -p "<brief>" --print-timeout 30m --dangerously-skip-permissions
```

- **Working directory:** `agy` has no `--cd` flag; launch it with the empty temporary directory as the process working directory. Do not pass `--add-dir` for the project.
- **Fresh conversation:** omit `--continue` / `-c` and `--conversation <id>`; without them a print-mode run does not resume prior context.
- **Timeout:** set `--print-timeout` explicitly — defaults vary by version.
- **Permissions:** headless runs cannot answer approval prompts; unapproved actions are denied and the run continues. Pre-grant only the needed operations in `~/.gemini/antigravity-cli/settings.json` (`permissions.allow`), or use `--dangerously-skip-permissions` in a disposable environment. `--sandbox` adds terminal restrictions but can also block a browser or computer-use tool.
- **Operation tools:** an MCP or CLI tool must already be configured for `agy` or available on the process `PATH`. Newer versions expose `--output-format`, `--mode`, `--model`, `--agent`, and `--json-schema`; do not pass `--agent` unless you intend to load that agent's definition.
- **Context loading caveat:** the CLI docs do not document whether project instruction files, skills, or global memory from the working directory or home are loaded in print mode. The empty directory removes the project side; inspect `~/.gemini/antigravity-cli/` for global memory or agent config if they exist. Start with a cheap dry run that asks the agent to list any instructions, skills, memory, or files it can see, and record the observed isolation level.
