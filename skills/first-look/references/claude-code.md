# Claude Code isolation

Check `claude --help` and the [bare mode documentation](https://code.claude.com/docs/en/headless) for the installed version. Bare mode skips subscription and OAuth login. For the Anthropic API it requires an existing `ANTHROPIC_API_KEY` or an `apiKeyHelper` supplied through settings. Supported third-party providers use their own credentials. If authentication is unavailable, choose another isolated session. Keep secrets out of the brief.

From an empty temporary directory outside the project, with the brief and observer protocol supplied as text:

```bash
claude --bare -p "$brief" \
  --disable-slash-commands \
  --system-prompt "$observer_protocol"
```

Bare mode skips automatic discovery of project guidance, memory, and MCP servers. It also skips ordinary hooks. If the run depends on those controls, use a different setup. Keep permissions narrow. Restrict available tools to the authorized UI operations and return the account through stdout. For MCP, supply the needed server with `--mcp-config` and `--strict-mcp-config`. Avoid adding the project with `--add-dir`.

Check inherited context and tools before testing. A working directory does not confine shell or filesystem access.
