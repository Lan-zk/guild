# Antigravity CLI isolation

Check `agy -p --help` for installed flags and use an already authenticated environment. From an empty temporary directory outside the project, with the brief supplied as text:

```bash
agy -p "$brief" --print-timeout 20m --sandbox --disable-slash-commands
```

Adjust the timeout to the agreed budget. Start a fresh conversation without continuing an existing one, adding the project directory, or loading a product-specific agent. Verify the selected workspace, inherited instructions, memory, and tools before relying on isolation.

Use only authorized UI operations available to the session. The sandbox restricts terminal access and may block a required tool. If necessary, switch to a suitable isolated environment or report the limitation. Capture the report from stdout.
