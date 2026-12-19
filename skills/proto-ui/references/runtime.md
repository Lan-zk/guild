# Runtime integration

Deliver the HTML with the bundled runtime CSS and JS inlined inside `<style id="proto-ui-style">` and `<script id="proto-ui-script">`; do not link to the asset files by path. The runtime script must come after `#proto-app` and the data block so `ProtoUI` exists when page code runs.

For deterministic inlining, keep the two runtime slots exactly as shown. Run `python3 <skill-dir>/scripts/inline_runtime.py <prototype.html>` on the working copy. The [Python 3 helper](../scripts/inline_runtime.py) replaces both slots in place. When updating an existing file, restore the slots in place of the old runtime blocks first. Without Python, inline the bundled [CSS](../assets/proto-ui.css) and [JavaScript](../assets/proto-ui.js) directly.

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

## Views and navigation

- Each `.proto-view` needs `data-proto-view` (unique id). Runtime toggles `hidden`/`.is-active`; only one view is visible at a time.
- Group states of the same screen with the same `data-proto-screen`; `data-proto-title` is the screen title shown in the index menu; `data-proto-state` is the state label (defaults to 默认/Default).
- For simple navigation add `data-proto-go="view-id"` to a button/anchor; runtime prevents the default action and switches views. For transitions that depend on validation or state, call `ProtoUI.show('view-id')` from your logic instead and avoid also setting `data-proto-go` on the same element.
- Listen to `document` event `protoviewchange` (detail `{ view }`) if your script needs to react to a view change. Annotation content refreshes automatically on view change.
- Public API: `ProtoUI.show(viewId)`, `ProtoUI.getView()`, `ProtoUI.enterAnnotations()`, `ProtoUI.exitAnnotations()`, `ProtoUI.startTour()`.

## Annotation data

The chrome follows `<html lang>` (Chinese or English). Override with `lang` (`zh` or `en`) or translate the `labels` keys from `DICT` in the runtime. Optional `"viewport": {"width": 1440, "height": 900}` sets the logical frame size in annotation mode. Omitting it uses the browser window size.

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

## Walkthrough behavior

Each `tour.steps` item names its `view`, visible `target` selector, `title`, and `body`. Start, Previous, and Restart can position the reviewer on a step's view. Forward progress follows the product:

- **Different next view:** the tour waits for the prototype to navigate to that view, even for asynchronous actions. This takes precedence over `advanceOn`. Next is disabled. Include the actual navigation control in the current step and set the destination view on the next step.
- **Same view or last step:** use `advanceOn: "protosuccess"` for a conditional action. Only after success, dispatch `target.dispatchEvent(new Event('protosuccess', { bubbles: true }))` from the step target while it is still mounted. Next or Finish stays disabled until the event.
- **Unconditional steps:** use `click` (default), `input`, `change`, or `submit` only when the event itself completes the step. Reviewers can also use Next. Use `manual` for reading steps that advance only with Next.

For example, a save button that must pass validation should lead to a step on the actual saved view. If saving updates a badge in place, signal `protosuccess` on the button after the badge updates. Neither a click nor a submit event establishes success.
