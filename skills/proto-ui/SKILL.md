---
name: proto-ui
description: Build or update an offline, interactive HTML prototype for design handoff, with toggleable developer annotations and an optional walkthrough.
---

# proto-ui

Produce one self-contained HTML file that serves two audiences at once:

- **Clean mode (default):** the real product interface as a user would see and use it.
- **Annotation mode:** the same interface framed in the center of an adaptive stage, with compact collapsed note cards placed around it and connector lines pointing to the features they explain. Selecting a card, pin, or annotated target expands its full note in place; step walkthroughs are available when needed.

Follow the user's direction, visual references, and existing design system. Where the design is open, choose the layout, visual style, and interaction patterns that fit the audience and task. Ask only when an unresolved product decision materially changes the prototype.

## Deliverable

- Write a single HTML file, defaulting to `docs/prototypes/<feature-slug>.html` unless the user names another path. Do not invent new top-level directories. If the target file already exists and this is not an explicit update request, confirm before overwriting.
- Pure HTML/CSS/JS with no build step, no frameworks, no CDN, no external fonts/images/network requests. The file must work offline via `file://`, and assets must live in-memory (inline SVG, CSS, data URIs).
- Use the requested language throughout the UI, annotations, and walkthrough. Infer the device and viewport from context, defaulting to desktop web.

## Prototype UI (clean mode)

- Build the actual interface the end user will operate: real labels, realistic domain data, no lorem ipsum, no placeholder boxes, no tutorial or explanatory copy about the prototype itself.
- Draw names, fields, statuses, copy, and data from the user's materials and product domain. Do not carry sample data from other prototypes, invent extra business rules, or include real credentials, tokens, or personal/production data. When a value is unknown, use a minimal plausible example and flag the assumption in the annotation or handoff.
- Write product copy in the user's language and interface terms; empty and error states say what happened and what the user can do next.
- Make the states that matter to the flow reachable through real interactions or the screen/state index. Common ones are default, empty, loading, error, success, and disabled; add domain-specific states when the flow implies them (async progress or recovery, permission/approval limits, quota, offline, AI streaming/uncertainty/manual review) and skip irrelevant ones. The index only lists `.proto-view` sections, so any state reviewers should jump to directly or annotate needs its own view; transient in-flow states can stay in place.
- Implement real interactions in memory: validation, filters, dialogs, navigation, disabled states, toasts. Refreshing the page resets the prototype.
- Every visible control must resolve: perform its modeled action, be visibly disabled with a reason, or show an explicit out-of-scope notice. No dead buttons or links; do not fake results for actions outside the prototype boundary—state the boundary in the interface or annotation.
- Meet a baseline of real-product behavior: native semantic elements and labels, the modeled flow works by keyboard with visible focus, dialogs close on Escape and return focus to their trigger, field errors are tied to their inputs, no essential action depends on hover, `prefers-reduced-motion` is respected, and state is conveyed by more than color alone.
- Layout must hold from narrow to wide windows for desktop prototypes and fit the target viewport for mobile; avoid clipped text, overlapping controls, and page-level horizontal scroll.

## Developer handoff

Use the [runtime integration guide](references/runtime.md) when building the HTML. It includes the skeleton, optional Python 3 inliner, navigation API, annotation format, and walkthrough events. Keep the UI inside `#proto-app` and scope its styles so it remains usable when moved into the annotation frame. Keep product logic separate from the bundled runtime.

Use the [annotation guide](references/annotation-writing.md) to explain behavior an implementer could misinterpret. Include a walkthrough if requested or when trying the sequence clarifies the design. The product controls whether an action succeeds. A walkthrough must never bypass validation or claim success during a pending or failed action. Omit optional steps that cannot model the result faithfully.

## Verify before handing off

Open the delivered file in an available browser and check it as a user and as a developer, using the relevant [presentation checks](references/presentation-checklist.md). The delivered result should hold up on the checks that define the experience:

- The main flow and key states work through real interactions in clean mode, with realistic data, no dead controls, and no console errors.
- Annotation mode and the walkthrough (when included) behave as described: the frame adapts to leave room for cards, connector lines track their targets, collapsed cards expand in place, and the layout stays usable at wide and narrow widths (or the target mobile viewport).
- The file opens offline with no external network requests and no `[proto-ui]` warnings (missing targets or bad selectors).

Review the rendered result and fix visible problems before handoff. Tell the recipient where the file is, what is modeled, what is intentionally left out or simulated, and what was not verified (for example, if no browser was available).
