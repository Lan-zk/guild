---
name: proto-ui
description: Build an interactive HTML prototype deliverable with a clean product UI plus toggleable connector-line annotations and an optional step walkthrough for developers. Use when asked to create or update a frontend prototype or clickable demo to communicate a design to developers. Not for production frontend implementation, requirements analysis, or defining visual style.
---

# proto-ui

Produce one self-contained HTML file that serves two audiences at once:

- **Clean mode (default):** the real product interface as a user would see and use it.
- **Annotation mode:** the same interface framed in the center of an adaptive stage, with compact collapsed note cards placed around it and connector lines pointing to the features they explain. Selecting a card, pin, or annotated target expands its full note in place; step walkthroughs are available when needed.

This skill defines the prototype deliverable only. It does not analyze requirements, choose the visual style, or decide how the frontend will be implemented. Follow the user's stated design direction and visual references; they own the style. Do not add implementation advice to annotations.

## Deliverable

- Write a single HTML file, defaulting to `docs/prototypes/<feature-slug>.html` unless the user names another path. Do not invent new top-level directories. If the target file already exists and this is not an explicit update request, confirm before overwriting.
- Pure HTML/CSS/JS with no build step, no frameworks, no CDN, no external fonts/images/network requests. The file must work offline via `file://`, and assets must live in-memory (inline SVG, CSS, data URIs).
- Prefer going straight to the prototype; ask only when a missing decision would materially change the deliverable (unless the user asked for a plan first).
- Match the user's language throughout the prototype UI, annotations, and walkthrough. The runtime chrome follows `<html lang>` (`zh*` defaults to Chinese, `en*` to English); override via `lang` (`"zh"`/`"en"`) or `labels` (keys listed in the `DICT` table at the top of `assets/proto-ui.js`) in the data block when needed.
- Infer the target viewport from context (desktop or mobile); default to desktop web. Optional `viewport: {"width": 1440, "height": 900}` in the data block sets the logical viewport framed in annotation mode; omit it to use the browser window size.

## Prototype UI (clean mode)

- Build the actual interface the end user will operate: real labels, realistic domain data, no lorem ipsum, no placeholder boxes, no tutorial or explanatory copy about the prototype itself.
- Draw names, fields, statuses, copy, and data from the user's materials and product domain. Do not carry sample data from other prototypes, invent extra business rules, or include real credentials, tokens, or personal/production data. When a value is unknown, use a minimal plausible example and flag the assumption in the annotation or handoff.
- Write product copy in the user's language and interface terms; empty and error states say what happened and what the user can do next.
- Make the states that matter to the flow reachable through real interactions or the screen/state index. Common ones are default, empty, loading, error, success, and disabled; add domain-specific states when the flow implies them (async progress or recovery, permission/approval limits, quota, offline, AI streaming/uncertainty/manual review) and skip irrelevant ones. The index only lists `.proto-view` sections, so any state reviewers should jump to directly or annotate needs its own view; transient in-flow states can stay in place.
- Implement real interactions in memory: validation, filters, dialogs, navigation, disabled states, toasts. Keep all persistent state in memory; refresh resets the prototype.
- Every visible control must resolve: perform its modeled action, be visibly disabled with a reason, or show an explicit out-of-scope notice. No dead buttons or links; do not fake results for actions outside the prototype boundary—state the boundary in the interface or annotation.
- Meet a baseline of real-product behavior: native semantic elements and labels, the modeled flow works by keyboard with visible focus, dialogs close on Escape and return focus to their trigger, field errors are tied to their inputs, no essential action depends on hover, `prefers-reduced-motion` is respected, and state is conveyed by more than color alone.
- Layout must hold from narrow to wide windows for desktop prototypes and fit the target viewport for mobile; avoid clipped text, overlapping controls, and page-level horizontal scroll.
- Keep all prototype markup inside `#proto-app`: annotation mode moves that element into its scaled frame, so anything outside it is left behind. Isolate prototype styles from the runtime chrome (scoping them under `#proto-app` is simplest), and keep the page background neutral since annotation mode uses it as the stage.
- Treat the inlined runtime as fixed: implement prototype behavior in page code instead of changing how the runtime behaves.

## Runtime integration

Deliver the HTML with the bundled runtime CSS and JS inlined inside `<style id="proto-ui-style">` and `<script id="proto-ui-script">`; do not link to the asset files by path. The runtime script must come after `#proto-app` and the data block so `ProtoUI` exists when page code runs.

The skeleton below is a minimal example—adapt the markup and styling freely while keeping the required ids, data attributes, and script order.

```html
<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Feature prototype</title>
  <style>
    /* prototype styles, scoped under #proto-app */
  </style>
  <style id="proto-ui-style">/* contents of assets/proto-ui.css */</style>
</head>
<body>
  <div id="proto-app">
    <section class="proto-view is-active" data-proto-view="list-default"
             data-proto-screen="list" data-proto-title="订单列表" data-proto-state="默认">...</section>
    <section class="proto-view" data-proto-view="list-empty" hidden
             data-proto-screen="list" data-proto-title="订单列表" data-proto-state="空状态">...</section>
  </div>

  <script type="application/json" id="proto-ui-data">
  {
    "title": "订单管理原型",
    "initialView": "list-default",
    "annotations": [],
    "tour": { "steps": [] }
  }
  </script>
  <script id="proto-ui-script">/* contents of assets/proto-ui.js */</script>
  <script>
    /* prototype interactions */
  </script>
</body>
</html>
```

### Views and navigation

- Each `.proto-view` needs `data-proto-view` (unique id). Runtime toggles `hidden`/`.is-active`; only one view is visible at a time.
- Group states of the same screen with the same `data-proto-screen`; `data-proto-title` is the screen title shown in the index menu; `data-proto-state` is the state label (defaults to 默认/Default).
- For simple navigation add `data-proto-go="view-id"` to a button/anchor; runtime prevents the default action and switches views. For transitions that depend on validation or state, call `ProtoUI.show('view-id')` from your logic instead and avoid also setting `data-proto-go` on the same element.
- Listen to `document` event `protoviewchange` (detail `{ view }`) if your script needs to react to a view change. Annotation content refreshes automatically on view change.
- Public API: `ProtoUI.show(viewId)`, `ProtoUI.getView()`, `ProtoUI.enterAnnotations()`, `ProtoUI.exitAnnotations()`, `ProtoUI.startTour()`.

### Annotation data

Put `title`, optional `lang`, `labels`, `viewport`, `initialView`, `annotations`, and `tour` in `#proto-ui-data`. Each annotation:

```json
{
  "view": "list-default",
  "target": "[data-proto-anno='search']",
  "title": "搜索与筛选",
  "summary": "按订单号或客户名称筛选列表",
  "body": "输入关键字或切换状态筛选后即时过滤列表。\n- 无匹配结果时进入空状态视图。\n- 清空条件恢复完整列表。"
}
```

- `target` is a CSS selector resolved inside the active view. Prefer stable hooks like `data-proto-anno="..."` on the element the note points to.
- Set `view` when the target exists only in a specific state; omit it only for elements shared across views.
- Array order is the displayed numbering; arranging notes in the order of the main interaction flow usually reads best. Notes whose target is missing log one console warning and are skipped, so verify every selector.
- `summary` is the optional one-line teaser shown on the collapsed card. When omitted, the runtime derives one from the first line or sentence of `body`; set it explicitly when that sentence is not a good glancing summary.
- Cards start collapsed around the frame so the prototype stays as large as possible. Clicking a card, its pin, or its annotated target expands the full `body` in place; clicking another annotated feature switches the expanded card, and clicking the active card again, clicking blank space, or pressing Escape collapses it. The expanded card may overlay neighboring cards but never resizes the frame.
- Put the annotation writing standard in [`references/annotation-writing.md`](references/annotation-writing.md).

### Step walkthrough

A walkthrough helps when the main flow is easier to understand by doing it, for example when it spans multiple screens or a sequence of dependent actions. Skip it for simple single-screen or local prototypes unless the user asks for one. Keep it focused on the main path; a handful of steps is usually enough, each describing what to do and what should happen.

Each step supports `view`, `target`, `title`, `body`, and `advanceOn`:

- `advanceOn: "click"` (default) advances when the developer performs the click inside the target on the prototype. Other DOM event types (`input`, `change`, `submit`) can be used instead.
- `advanceOn: "manual"` requires clicking Next; use it for reading/decision steps.
- The step panel always offers Previous, Next (Finish on the last step), and Exit. The runtime highlights the step target and auto-switches to `step.view` when set.

## Verify before handing off

Open the delivered file in an available browser and check it as a user and as a developer, using [`references/presentation-checklist.md`](references/presentation-checklist.md) for the full pass. The delivered result should hold up on the checks that define the experience:

- The main flow and key states work through real interactions in clean mode, with realistic data, no dead controls, and no console errors.
- Annotation mode and the walkthrough (when included) behave as described: the frame adapts to leave room for cards, connector lines track their targets, collapsed cards expand in place, and the layout stays usable at wide and narrow widths (or the target mobile viewport).
- The file opens offline with no external network requests and no `[proto-ui]` warnings (missing targets or bad selectors).

Review the rendered result and fix visible problems before handoff. Tell the recipient where the file is, what is modeled, what is intentionally left out or simulated, and what was not verified (for example, if no browser was available).
