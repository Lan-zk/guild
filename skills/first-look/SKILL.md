---
name: first-look
description: Test an app's usability with a clean-context first-time-user agent, then diagnose mental-model mismatches and interaction-design problems from its experience report. Use when evaluating onboarding, discoverability, or UX for a full app or a set of user goals, on web or desktop.
---

# First Look

A first look has two separated roles. A clean-context experiencer who knows nothing about the product uses the running app through the user's browser or computer-use tools and writes a first-person experience report. You, the main agent, know the code and design and analyze that report to find where a newcomer's mental model diverges from the product's. Keep the roles apart: the experiencer's value comes from not knowing what you know, and your diagnosis needs knowledge it cannot have.

## 1. Set up the run

Infer what you can from the conversation and environment, then confirm one compact setup with the user before launching: app entry point, the operation tooling the user provides (browser or computer-use skill, MCP server, or CLI — use it as given; this skill neither picks nor installs it), mode, background disclosure, and prepared environment or account. Ask only what you cannot infer and what would change the test.

- **Mode.** Full exploration covers the app as a newcomer would meet it. Feature matrix tests a list of goals. Word each matrix item as a user goal ("share a report with a colleague"), not an internal feature name; derive the list from code or product docs and confirm it with the user. Split a large matrix across independent experiencers.
- **Background.** Default to none. At most one sentence that a first-time visitor could plausibly know (for example the product category), and only after the user confirms it is fair.
- **Access.** Use the logged-in environment or test account the user provides; put only the access details the experiencer needs in the brief. A captcha, 2FA prompt, or missing credential goes to the real user. If that blocks the run, record it as a blocker and continue with what remains reachable.

## 2. Launch an isolated experiencer

The experiencer must run in an empty temporary directory outside the project, in a new agent process with no conversation history, and load none of the project's instructions, skills, docs, or code. It may use only the running app through the supplied tools. Pick the host recipe from [references/claude-code.md](references/claude-code.md), [references/codex.md](references/codex.md), or [references/agy.md](references/agy.md). If none is usable, use the host's closest clean-session mechanism; if you must fall back to a subagent inside your own session, record the isolation level and likely contamination in the report.

The brief tells the experiencer the app entry, how to operate it, any confirmed background, mode and goals, the budget, and where to write its report. It must not include feature lists, architecture, known issues, or hints about what confusion to look for.

The brief also sets the observer protocol:

- Before acting, write what you expect the app to do. After acting, note what actually happened and any mismatch, keeping your expectation separate from what you saw.
- Behave as a real newcomer: follow what seems natural, wander when unclear, retry once if it appears worthwhile, and give up when you would. Do not be systematic for the sake of coverage, and do not explain away confusing behavior on the app's behalf.
- Stay on the UI. Do not read the repository, source code, design docs, or app internals. Use only what the UI shows, plus any background in this brief.
- Record exact UI wording and keep evidence for each confusion (screen, quote, step, or screenshot path).
- End with what you now believe this app is and how it works, including areas where you remain unsure. Do not suggest fixes.
- Budget defaults: full exploration about 40 interactions or 20 minutes, stopping earlier once new screens stop adding anything; feature matrix until each goal is achieved, blocked, or cannot be found. Enforce a hard timeout with the host.

Have the report written in the user's or interface's language, with no length limit and no required format — require the content above and let the experiencer choose its own structure. The report is final; do not ask the same experiencer follow-up questions.

## 3. Analyze the report

Read the report as a claim about what a newcomer perceived, not as verified fact. Check each confusion, mismatch, and blocked path against the real UX, copy, and behavior in the design and implementation before judging it. Distinguish three cases: a real mental-model mismatch or interaction defect; an intentionally hidden or later-stage feature that is obvious once discovered (normal, not a problem); and a simulation artifact such as a user tool's failure, background deliberately withheld, model over-cooperation, or a misread screen.

Write one connected assessment for the user rather than a fixed checklist of dimensions: what the newcomer took the app to be, where that diverged from the intended model, what in the interface caused the divergence (labels, placement, missing cues, flows that assume knowledge), and which issues are worth acting on and why. Ground every accepted issue in report evidence — verbatim wording, steps, screenshots, an explicit observation — and note what remains uncertain: limitations of simulated users, any isolation gap, and goals the budget did not cover. You may propose fixes here, since the experiencer was told not to.

## 4. Store and close

Keep the run's artifacts in `docs/first-look/<timestamp>/` in the project: the brief, the experiencer's report unchanged, and your analysis. Collect the report from the isolated environment, then remove the temporary directory. Report the outcome to the user in their language.
