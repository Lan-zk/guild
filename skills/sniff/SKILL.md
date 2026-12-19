---
name: sniff
description: Run a quick, read-only static review of specified code or uncommitted changes. Use for a sanity check or pre-commit pass focused on actionable defects.
---

Review the requested scope. By default, inspect staged, unstaged, and relevant untracked changes. For a pre-commit check, distinguish what will ship from local changes that might mask a defect.

Follow nearby code as far as needed to establish a realistic trigger and its consequence. A subtle bug is worth reporting when the evidence is clear. Keep the investigation lightweight and skip stylistic preferences, speculative risks, and unrelated refactoring.

For each supported finding, identify the location, how it fails, the impact, and a small fix when useful. If nothing actionable surfaced, say so plainly and keep the conclusion bounded by what you checked.
