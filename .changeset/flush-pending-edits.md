---
"@trycourier/react-designer": minor
---

Add `useFlushPendingEdits`, which writes every edit still waiting in an editor's debounce (email body and subject, sidebar forms) into the template content and returns that content. A host calls it before leaving the editor, so an edit typed just before navigating away reaches its save instead of being dropped when the editor unmounts.
