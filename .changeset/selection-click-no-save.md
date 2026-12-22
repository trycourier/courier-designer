---
"@trycourier/react-designer": patch
---

Clicking a block in the In-App, Slack or Teams editor no longer rewrites the template. Marking the clicked block as selected changes the document, and those channels re-converted it on every change, which stored plain Slack and Teams text in the rich shape and triggered a save without an edit. Updates that only mark the selection are now ignored, unless a content edit came before them (a host that debounces `onUpdate` may only pass that last update on).
