---
"@trycourier/react-designer": minor
---

Make a block's actions usable from the keyboard and by screen readers in the email editor. The actions panel's buttons now have accessible names ("Remove formatting", "Duplicate block", "Delete block", in a "Block actions" group), and so does the drag handle ("Move block"). Clicking an image or divider (or reaching it with Tab) now selects it in the editor instead of moving focus off the editor, so Backspace and Delete remove it and undo brings it back. Tab from such a block moves into its actions panel, Tab and Shift+Tab move between the panel's buttons, Tab past the last one goes on to the next block, and Escape goes back to the block. In a paragraph, heading, list or quote, the text toolbar (Alt+F10) now ends with the same actions, so they can be reached without changing how Tab works in text. An action pressed from the keyboard returns focus to the editor, on the block it leaves selected.
