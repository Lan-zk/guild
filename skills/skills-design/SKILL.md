---
name: skills-design
description: Design, revise, or review Agent Skills. Use to decide whether a skill is warranted, improve when it activates, or evaluate its effect on real tasks.
---

Give the model what it needs to do better, and leave it free to find the best way. Explain design decisions through their effect on the user's task. Edit files when the user asks for implementation.

## Identify the contribution

Start with the recurring outcome and what the target model can already do in its environment. Look for evidence in real requests, results, existing skills, and available tools. What would the agent miss, get wrong, or repeatedly have to reconstruct? Distinguish observed gaps from assumptions.

A one-off request may need only a prompt. Repository-wide rules can live in project guidance. A skill earns its place when reusable knowledge, judgment criteria, tools, or a delivery contract improve a distinct task. Revisit workarounds when models or hosts change. If the benefit has disappeared, recommend simplifying or retiring the skill.

## Decide what to constrain

- Define the outcome and how to recognize success. Preserve scope, evidence standards, and conditions essential to correctness. Derive permission for side effects from the user request and host rules.
- For each instruction, ask two questions. **What failure would removing it invite? What better approach could keeping it prevent?** Explain the reason behind a constraint. Leave reasoning, tools, sequence, and presentation open wherever several approaches work.
- Supply the distinctions or facts that change decisions. Point to authoritative sources for changing information. Use examples or templates when consistency matters, exact steps when order matters, and scripts when repeatable execution improves reliability.
- Make the task recognizable from the name and description. Check what the host actually shows during selection and compare nearby skills. Preserve established invocation names and install paths unless a change is requested. Separate tasks with different activation conditions.
- Keep shared guidance in `SKILL.md`. Link to bundled details by relative path where they become useful. Document dependencies that affect portability.

## Verify the effect

Check the package and links. For representative tasks, define observable success before comparing runs under the same model, tools, and conditions. Test selection separately from task quality, including similar requests that should skip the skill.

Compare a new skill against no skill and a revision against the previous version. When changing models or reassessing the skill's value, include the unassisted model as well. A revision can beat its predecessor while still reducing performance. Look for displaced user requirements, lost alternatives, extra turns, and cost where relevant.

Scale checks to the risk. Report what actually ran and what remains a prediction. Use failures to refine the guidance.

Consult [authoring and evaluation references](references/sources.md) for host behavior, design tradeoffs, and evaluation methods.
