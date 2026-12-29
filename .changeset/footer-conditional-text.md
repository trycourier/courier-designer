---
"@trycourier/react-designer": minor
---

`RichTextEditor` keeps and edits conditional text. Documents can carry a `conditional` mark whose `data` attribute is the host's stored condition, kept as is. Pass `renderConditionEditor` to show a "Condition" button in the toolbar and render your own condition editor for the selected text. Conditional text has a dashed underline while the editor is editable. Typing, pasting or inserting in it, or right next to it, keeps the condition. Enter starts a line without it, and the arrow key pointing past the end of a line leaves it. Without the prop the toolbar is unchanged. An outside click now closes the toolbar right after one of its buttons was pressed, too.
