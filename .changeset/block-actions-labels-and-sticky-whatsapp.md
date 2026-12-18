---
"@trycourier/react-designer": patch
---

Block actions: the clear formatting, duplicate and delete buttons get an `aria-label` and a `title`. They now sit in a `courier-actions-rail` wrapper that adds no box by default; WhatsApp turns it into a full-height rail so the buttons follow the scroll down a long body block instead of staying at its middle.
