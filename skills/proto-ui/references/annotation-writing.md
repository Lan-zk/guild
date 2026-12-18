# Annotation writing standard

Annotations explain a prototype to the developer who will implement it. Each note answers two questions: what is this part for, and how is it supposed to behave. They are design-intent notes, not a user manual and not a technical design document.

## Audience and tone

- Write for a frontend developer who can already see the interface. Do not describe colors, layout, or visual appearance.
- State behavior as rules of the designed product: triggers, resulting interface changes, state transitions, and edge cases the implementation must respect.
- Do not prescribe implementation: no framework or component names, no CSS/API suggestions, no data-model advice, no "consider using..." or "建议...". Describe the intended behavior and let the implementation follow.
- Describe what this prototype actually demonstrates. Unresolved decisions are allowed when clearly marked as assumptions or questions; future roadmap items and unreachable behavior are not.
- Use the user's language and the same product terms that appear in the interface.

## What to annotate

Annotations are most useful on **feature points** — places where design intent, interaction rules, state changes, or exception handling matter:

- Actions with conditions or consequences: validation, confirmation, side effects on other views, navigation rules.
- Inputs with constraints: required fields, formats, limits, disabled reasons, defaults.
- Filters, search, sorting, selection, and list rules (empty result, bulk actions).
- State feedback: empty, loading, error, success, disabled, permission-limited states.
- Cross-screen flows: where an action leads and what state it leaves behind.

Usually not worth annotating:

- Decorative or static elements with no behavior rule.
- Obvious patterns already proven by the interface (do not annotate every button with "click to submit").
- Repeated instances of one pattern — annotate one representative element and cover repeated cases in its body.
- Whole containers when a specific control inside them is the subject.

Aim for one note per feature point: split when a single area carries unrelated rules, and merge elements that implement one mechanism (for example, search input and status filter). Order notes along the main flow when that makes them easier to follow; array order is the number shown on the prototype.

## Fields and structure

### `title`

A short functional name that uses the interface's own term when one exists. Avoid generic labels such as "Feature 1" or "Button".

### `summary`

An optional one-line teaser shown under the title on the collapsed card. Make it a short takeaway a reader can scan around the prototype—typically one phrase (roughly a dozen to twenty CJK characters, or a short clause in English). If omitted, the runtime uses the first line or sentence of `body`, so set it explicitly when the body opens with setup rather than the key rule.

### `body`

Plain text; use `\n` for line breaks. Include what a developer needs and can't just infer from the screen:

- **Purpose** — what this element does and why it exists.
- **Interaction / state rules** — `trigger → UI change → state or navigation result`; include defaults, conditional behavior, and what persists within the session.
- **Edge / exception cases** — when relevant: empty, loading, error, disabled, validation, duplicate submission, limits.

Omit anything obvious from the interface. If a note starts covering unrelated mechanisms, split it or keep only the rules an implementer could get wrong.

### `view` and `target`

- `target` must select the specific visible element or semantic region the note points to, ideally through a stable hook such as `[data-proto-anno='search']`. Point at the panel or control itself, not a transparent backdrop or outer wrapper.
- Set `view` to the view id where the element exists. Omit it only when the same element and behavior exist across multiple views.
- Each selector is resolved inside the active view; a missing target logs a `[proto-ui]` warning and drops the note.

## Assumptions and boundaries

- Distinguish inferred or open decisions from settled behavior and state the question—for example, prefix the `body` with `【待确认】` or `[To confirm]`. Do not present a guess as confirmed behavior.
- If an action's result is simulated or deliberately outside the prototype's scope, say so in the note, for example "提交仅演示前端校验与成功态，不包含真实创建". This is a behavior boundary, not implementation advice.

## Examples

Good:

```json
{
  "view": "list-default",
  "target": "[data-proto-anno='search']",
  "title": "搜索与状态筛选",
  "summary": "按订单号或客户名称筛选列表",
  "body": "按订单号或客户名称筛选列表，与状态筛选同时生效。\n- 输入或切换筛选后列表即时更新，条件同时清空时恢复完整列表。\n- 无匹配结果时切换到空状态视图，空状态可一键清空条件返回默认列表。"
}
```

```json
{
  "view": "create",
  "target": "[data-proto-anno='submit']",
  "title": "提交订单",
  "summary": "校验通过后创建订单并返回列表",
  "body": "校验通过后创建订单并返回订单列表。\n- 客户名称和订单金额必填，金额需大于 0；不满足时停留当前页并在字段下方提示。\n- 提交成功的新订单出现在列表首行，状态为待处理。\n- 提交过程中按钮禁用，避免重复提交。"
}
```

Poor:

- `"title": "按钮"`, `"body": "点击按钮提交表单。"` — describes the obvious, no rule or state.
- `"body": "建议用弹窗组件实现，调用创建接口后刷新表格。"` — implementation advice, not design intent.
- One note labeling the entire page with a paragraph covering every widget — too coarse; split by feature point.

## Walkthrough steps

The walkthrough (`tour.steps`) is a guided main path, not a second annotation set.

- Use it when the main flow benefits from being shown step by step (for example, multiple screens or dependent actions); simple single-screen prototypes usually don't need one unless requested. Focus on the main path; a handful of steps is usually enough.
- Each step has `view`, `target`, `title`, `body`, and optional `advanceOn`.
- `title` names the action or decision at that point; `body` says what the developer should do in the prototype and what result to expect—keep it tighter than the corresponding annotation.
- Default `advanceOn: "click"` advances after the developer performs the action on the target; use other DOM event names (`input`, `change`, `submit`) when the meaningful action is not a click, and `"manual"` for steps that only require reading.
- Set `view` on every step that targets a different screen or state; the runtime switches to it automatically before highlighting.
- The flow should end on a meaningful outcome (for example, back to the list with the new item visible), not mid-form.
