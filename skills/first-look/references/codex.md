# Codex CLI isolation recipe

Use when the host has the OpenAI `codex` CLI. Verified against `codex-cli 0.174.0` (flag names and behavior change between versions; check `codex exec --help`).

```bash
cd <tempdir>
codex exec \
  --cd "<tempdir>" \
  --skip-git-repo-check \
  --ephemeral \
  --ignore-rules \
  -c project_doc_max_bytes=0 \
  --dangerously-bypass-approvals-and-sandbox \
  "<brief>"
```

- **Empty directory:** `--cd "<tempdir>"` plus `--skip-git-repo-check` keeps the agent outside any repository. Do not pass `--add-dir` for the project.
- **Project instructions:** `-c project_doc_max_bytes=0` suppresses `AGENTS.md` discovery. `CODEX_DISABLE_PROJECT_DOC=1` / `--no-project-doc` have been reported not to work reliably in some versions; verify with a dry run that asks the agent to list the instructions and files it sees. `--ignore-rules` only skips execpolicy `.rules` files, not `AGENTS.md`. A user-level `~/.codex/AGENTS.md` may still load; check whether it exists and record the contamination if it is non-trivial.
- **User config:** `--ignore-user-config` skips `~/.codex/config.toml`, but it also drops provider settings and MCP servers defined there and can break authentication. Use it only if you do not need them, or re-supply needed settings with `-c` overrides.
- **MCP operation tool:** configure it in `config.toml` or with `-c mcp_servers.<name>...` overrides; keep only the server the run needs.
- **CLI operation tool:** it must be on the process `PATH` and reachable through the shell tool.
- **Sandbox and approvals:** `--dangerously-bypass-approvals-and-sandbox` suits a disposable test environment; otherwise pick `-s read-only | workspace-write | danger-full-access` and accept that a browser or computer-use tool may need network or display access that a restricted sandbox blocks.
- **Sessions:** `--ephemeral` avoids persisting session files, and omitting `resume`/`fork` guarantees a fresh conversation. `-o <file>` captures only the last message; let the experiencer write its report to a file in the temporary directory.
