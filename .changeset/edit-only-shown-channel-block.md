---
"@trycourier/react-designer": patch
---

A template can hold several blocks for the same channel when it is written through the API. The editor shows the first one, and now saves only that one: the others keep exactly what was stored. The channel's editor says so, and the Remove channel confirmation says how many blocks it deletes. An error in a block that isn't shown names that block, and carries its number in the new `TemplateIssue.block`. Hosts with their own confirmation can read the same text from the new `useRemovesSeveralBlocks` hook.
