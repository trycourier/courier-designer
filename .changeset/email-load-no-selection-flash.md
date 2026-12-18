---
"@trycourier/react-designer": patch
---

Opening an email template no longer flashes a selected block. The editor's own load-time caret (initial content and autofocus) used to select the first or last text block, showing its settings panel and floating text toolbar for about 100ms before a timer cleared it. Those selections are now ignored; a selection the user makes is handled as before.
