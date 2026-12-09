---
"@trycourier/react-designer": patch
---

The email editor no longer overflows the stack when the selection covers a document made only of empty paragraphs. Assigning a paragraph id is now marked so Tiptap's clear-document step leaves it alone, and it stays out of the undo history. Node views also no longer throw during render when ProseMirror has already dropped their node: `safeGetPos` and `safeGetNodeAtPos` return `null` for a `getPos()` that throws, and the list and variable node views read their position through them.
