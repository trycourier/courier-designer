---
"@trycourier/react-designer": minor
---

Prop and behaviour changes that ship with the design studio v2 refresh:

- `TemplateProvider` takes `renderBlockConditions`, which renders the body of each block's "Conditional rendering" section in place of the built-in condition editor, for hosts with their own condition builder. It reads and writes the block's `if` as is.
- Email in code mode (raw HTML) now reports `rejected-variable` warnings for variables the host's validator rejects, in the base HTML and in each locale's HTML, as the visual editor already did.
- The SMS editor shows the message's character count (variables count as written, `{{name}}`) instead of its segment count.
- Tab and Shift+Tab move between blocks in the Slack, MS Teams, In-App, Push and WhatsApp canvases, as they already did in Email. Lists keep Tab for indenting and form fields keep their own Tab order. Escape clears the selection in all six (Push, In-App and WhatsApp had no Escape before), so the next Tab leaves the editor.
