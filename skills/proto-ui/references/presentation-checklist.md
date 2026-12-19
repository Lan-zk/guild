# Presentation checklist

Use this before handing a prototype to the user. Check what can be observed; report anything unverified.

## Packaging

- [ ] One self-contained `.html` file opens and works from `file://` with no server or build step.
- [ ] Runtime CSS and JS from `assets/` are inlined in `<style id="proto-ui-style">` and `<script id="proto-ui-script">`; nothing links to them by path.
- [ ] No external network requests: no CDN scripts/styles, remote fonts, remote images, or remote icons. Inline SVG, CSS, and data URIs only.
- [ ] `#proto-ui-data` parses as valid JSON. `title`, `initialView`, `annotations`, and `tour` (if present) match the markup.
- [ ] No console errors and no `[proto-ui]` warnings (missing targets, unknown views, invalid data).
- [ ] Interface, annotations, and walkthrough use the same language as the user; runtime chrome matches it (`lang` / `<html lang>`).

## Clean mode (the product prototype)

- [ ] Opens on the intended initial view with no annotation chrome except the small corner toggle button; no horizontal scroll or clipped layout.
- [ ] The interface looks and reads like the real product: real labels, realistic domain data from the task materials, no placeholder/lorem text, no invented extra business rules, and no tutorial copy explaining the prototype.
- [ ] Empty and error states use product copy that says what happened and what the user can do next.
- [ ] Primary flow completes end-to-end through real interactions (typing, selecting, clicking, validating, navigating).
- [ ] States that matter to the flow are reachable through real interactions or the state index: default, empty, loading, error, success, disabled where relevant, plus domain-specific states the flow implies; irrelevant states are not invented. States meant for direct review or annotation are selectable as views.
- [ ] Conditional behavior works: validation messages, disabled buttons, filters, confirmation/destructive steps, list updates after create/edit.
- [ ] All views are reachable from the UI; no dead buttons or links. Controls outside the modeled scope are visibly disabled with a reason or show an explicit boundary notice instead of pretending to work. Refreshing resets to the initial state.
- [ ] Real-product baseline: semantic controls with labels, the flow works by keyboard with visible focus, dialogs close on Escape and restore focus, form errors are tied to their inputs, no essential action relies on hover, `prefers-reduced-motion` is respected, state is not conveyed by color alone, and text/status contrast is readable.
- [ ] Layout holds without clipping, overlap, or page-level horizontal scroll at wide and narrow window widths (or at the target mobile viewport).

## Annotation mode

- [ ] The corner button and `Alt+Shift+A` both toggle annotation mode; exiting restores the prototype to its original place and leaves no annotation elements visible.
- [ ] Prototype sits centered in a scaled frame with visible margin on all four sides; the frame expands to use the stage area left around the cards and stays fully interactive (click, type, scroll) inside the frame.
- [ ] Cards start collapsed, showing only number, title, and one-line summary; every collapsed card is fully inside the viewport, does not overlap another card, and does not cover the frame.
- [ ] Clicking a card, its pin, or its annotated target expands the full body in place; only one card is expanded at a time, the expanded card stays inside the viewport and outside the frame, does not resize the frame, and may overlay neighboring cards. Clicking the active card again, clicking blank space, or pressing Escape collapses it.
- [ ] Every visible connector line starts at its card edge and ends at its target; pins sit on the target's corner.
- [ ] Numbering matches the pins and list entries.
- [ ] Hover a card → target highlights and line activates. Hover a target in the prototype → its card highlights. Clicking a card, pin, or target expands and highlights it; moving onto a non-annotated element clears the hover highlight.
- [ ] Switching views (from the prototype or the index) rebuilds cards, pins, and lines for the new view; no stale cards remain.
- [ ] The screen/state index lists every screen grouped with its states, marks the current view, and each entry switches correctly. Index and walkthrough buttons hide when not applicable.
- [ ] Scrolling inside the frame keeps pins and lines attached to targets; resizing repositions the frame, cards, and lines.
- [ ] Narrow windows or too many notes switch to the numbered list fallback: pins remain, entries select one focused card inside the viewport, and neither the list nor the focused card covers the frame or each other.
- [ ] Target elements are large enough to anchor a readable line and are not hidden behind overlays.

## Walkthrough (when included)

- [ ] Starts at step 1, follows product navigation, highlights the correct target, and hides annotation cards/lines/pins while active.
- [ ] Test a rejected action, a pending action, and a successful retry where relevant. Verify that neither an attempted action nor Next can skip a required result. Check same-view success signals and actual navigation across views.
- [ ] Reading steps advance manually. Previous, Finish, Restart, and Exit work where available.
- [ ] Every step's title and body describe the action and expected result; every target resolves without warnings.
- [ ] Finishing shows the completion panel; exiting returns to annotation mode or clean mode cleanly.

## Annotation content

- [ ] Each note explains purpose, interaction/state rules, and relevant edge cases — enough for a developer to implement without guessing behavior.
- [ ] Notes describe behavior actually demonstrated in the prototype; no future plans or unreachable states.
- [ ] Notes omit implementation advice and obvious static styling. Explain visual changes when they communicate behavior.
- [ ] No obvious or decorative notes; repeated instances are covered by one note; related notes are split by feature point.
- [ ] Titles name the feature using the interface's own terms; targets point at the specific control or region, not a backdrop or outer wrapper; `view` is set where the target is state-specific.
- [ ] Each collapsed card has a concise, accurate summary: an explicit `summary` where the first body sentence would make a weak teaser, or a readable derived fallback; summaries do not contradict the body.
- [ ] Descriptions match the behavior: triggers, state names, validation rules, and navigation destinations in the text match what the prototype does.
- [ ] Open assumptions or questions are distinguished from settled behavior (for example, marked `【待确认】` / `[To confirm]`); simulated or out-of-scope outcomes are described as boundaries, not presented as complete behavior.

## Verification evidence

- [ ] Rendered review at wide and narrow widths (or the target mobile viewport): visual hierarchy, clipping, overflow, focus visibility, and readability checked; the highest-impact problems fixed and rechecked.
- Test in a real browser when one is available: clean flow, annotation layout, interactions, index, walkthrough, narrow-window fallback, keyboard path, console.
- If no browser is available, statically verify JSON validity, selector presence per view, runtime inlining, and absence of external URLs, and tell the user which visual checks remain unverified.
- Final handoff states the file path, screens/states modeled, annotations/walkthrough included, intentionally omitted states or actions, simulated boundaries, and verification results.
