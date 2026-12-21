---
"@trycourier/react-designer": minor
---

New template issues, issue click-through and canvas selection exports.

- Two new issue codes, both warnings: `push-too-large` (a push whose title and body pass APNs' 4 KB limit, base or translated) and `low-contrast-text` (text colour too close to the background it is drawn on). `useTemplateIssues` and `collectTemplateIssues` can now return them, and `HandlebarsIssueCode` includes them, so TypeScript code that maps every code (a `Record<HandlebarsIssueCode, …>` or an exhaustive `switch`) needs the two new cases. `collectTemplateIssues` takes an optional `brandColors` map so brand colour refs are judged for contrast; `TemplateIssue` has an optional `path` for issues on nested blocks.
- Issue click-through: `useRevealTemplateIssue()(issue)` switches to the issue's channel, selects its block and focuses the input it is fixed in. `issueTarget(issue, content)` says where that is; a host tags its own inputs (subject, CC, …) with `data-issue-field` set to an `ISSUE_FIELD` value. Also exported: `revealTemplateIssueAtom`, `issueRevealRequestAtom`, `REVEAL_ISSUE_FIELD_EVENT`, and the `IssueFieldKey` and `IssueTarget` types.
- `selectCanvasBlock` and `clearCanvasSelection` select or clear a block on the canvas from host code.
- Types now exported: `ElementalCondition`, `ElementalConditionGroup`, `ElementalConditionExpression`, `ElementalConditionOperator`, `ElementalIfCondition`, `BlockConditionsRenderProps`, `RenderBlockConditions`, `LoadingRenderProps`, `RenderLoading`.
- The In-App entry in `CHANNELS` is labelled "In-App" (was "In-app"). Code that matches channels by label should match by `value` instead.
