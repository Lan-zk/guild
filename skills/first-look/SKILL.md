---
name: first-look
description: Evaluate onboarding, discoverability, or interaction design by having an isolated agent try a running app as a newcomer and analyzing where its expectations diverge from the UI.
---

Separate the newcomer who uses the app from the analyst who knows the product. The newcomer supplies evidence of an experience. The analyst investigates what the interface contributed to it.

## Set up a fair test

Use the requested entry point, audience, tools, and prepared environment. Infer routine details from context. Clarify only choices that would materially change the test or require permission. Use an authorized test account and scope actions to the agreed environment. Leave authentication challenges to the user and continue with reachable areas. Avoid exposing credentials, sending real messages, or changing live data.

Choose open exploration for first impressions or task-based exploration for specific goals. Express tasks in the user's language (“share a report with a colleague”). Exclude feature names or navigation hints that reveal the solution. Give only background the intended newcomer would have. Separate runs when learning one path would bias another.

## Preserve independence

Choose a session that excludes prior conversation, project instructions, code, documentation, product-specific skills, and memories. Check what the host actually inherits, including browser state. A fresh directory alone cannot establish isolation. For CLI setup, see [Claude Code](references/claude-code.md), [Codex](references/codex.md), or [Antigravity](references/agy.md).

If isolation is partial, disclose the exposure and limit claims accordingly. If the observer already knows the solution, offer a fresh-session brief or a clearly labeled expert walkthrough. Never present that walkthrough as a first encounter.

## Brief the newcomer

Supply the entry point, authorized UI tools, realistic background and goals, action limits, time budget, and how to return observations. Withhold internals, suspected problems, and desired conclusions. Set a host timeout for unattended runs. About 20 minutes or 40 interactions is a starting budget for open exploration. Adapt it to the task.

Ask the newcomer to use only the visible interface, follow plausible paths, and stop when they would naturally give up or when further exploration adds little. For meaningful surprises, record what they expected, what happened, and the UI evidence (wording, steps, or a screenshot). Capture important expectations before testing them when hindsight could distort the account. Finish with what they think the product does, unresolved questions, and goals reached or blocked. Leave diagnosis and fixes to the analyst.

## Interpret the evidence

Keep the original account intact. Clarify missing facts without suggesting an explanation, and label later recollections separately. Use a fresh observer for a new first impression.

Check consequential observations against the actual interface, behavior, and available design or implementation evidence. Distinguish misleading cues and interaction defects from deliberate tradeoffs, missing background, and simulation or tool errors. A deliberately hidden feature can still be too hard to find for a common goal.

Explain what the newcomer believed, which cues shaped that belief, what diverged from the intended behavior, and what is worth changing. Connect findings to specific observations and distinguish verified defects from hypotheses about real users. Include material isolation gaps and uncovered goals.

Return the assessment in the user's language. When a saved record is requested, keep the brief, original account, and analysis together (default `docs/first-look/<timestamp>/`), excluding sensitive data. Clean up only temporary resources created for this run after collecting needed evidence.
