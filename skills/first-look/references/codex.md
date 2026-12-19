# Codex CLI isolation

Check `codex exec --help` and the [CLI reference](https://developers.openai.com/codex/cli/reference/) for the installed version. From an empty temporary directory outside the repository, with the brief supplied as text:

```bash
codex exec --skip-git-repo-check --ephemeral \
  --sandbox read-only -c project_doc_max_bytes=0 "$brief"
```

Start a fresh conversation without resume or fork. Capture the final report from stdout. Ephemeral mode limits session persistence. The project document setting limits project guidance. Neither establishes a clean context by itself.

Check inherited instructions, skills, memory, and configured tools. Use only the required UI operations. Keep project directories out of the session and retain host permission rules. Read-only shell access still allows reads and does not restrict what a connected browser can do. If a required tool is blocked, use an authorized isolated setup or report the gap.
