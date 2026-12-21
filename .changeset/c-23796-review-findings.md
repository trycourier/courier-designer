---
"@trycourier/react-designer": patch
---

Template designer fixes:

- Revealing an issue no longer switches to a channel without a tab (one routing leaves out) or to `template`; requests no canvas can take are dropped. The tab list comes from the `useChannels` that passes `rendersTabs`; a host that draws its own tabs without it keeps the old behaviour, where any channel is switched to.
- Clicking body text in Email, WhatsApp, Push or SMS, or a WhatsApp button, no longer saves the template when nothing was edited, and in every channel content stored with its keys in a different order no longer counts as an edit (including Email's subject sync on open).
- Tab on a control outside the canvas (channel tabs, toggles, buttons) moves focus as usual instead of selecting the next block, and Tab can leave a canvas that holds a single block.
- The drag preview is styled for hosts that use `styles.scoped.css`.
- Edge auto-scroll keeps working after the canvas unmounts in the middle of a drag.
- With several editors on the page, revealing an issue focuses the field in the editor that revealed it, waiting for that editor's sidebar to render instead of taking another editor's field. Fields a host renders outside every editor (subject, HTML) are still found.
- Block action buttons (clear formatting, duplicate, delete) have tooltips, and duplicate uses a copy-with-plus icon so it no longer reads as copy.
- Dropping any block that holds text (a list, a button, a blockquote) puts the cursor in its text, as text and heading blocks already did.
- The drag preview no longer shows square corners behind its rounded card in Chrome.
- An empty text block in an editable canvas shows a dashed outline that turns to the focus colour on hover, so every channel shows where to type.
- The built-in subject field takes the ui-kit input look with a focus ring.
- The In-App preview header drops its filter and expand icons, and `InboxEditor` takes an optional `renderPreview` that, while read-only, renders the message (title, body, actions) in place of the built-in preview, so a host can show it in its real Inbox component.
- The Email, Slack and MS Teams side panels drop their inner wrapper's horizontal padding, so panel content ends on the sidebar's own 12px keyline in every channel.
- The design-size In-App canvas (`InboxEditor size="large"`) is now the 400px panel the Inbox component draws — its header, unread dot, "Now" time, title and body type and action buttons, in light and dark — instead of a phone outline, and stays editable inline.
- While a host renders the preview through `renderPreview`, `InboxEditor` no longer draws its own frame around it, and each action in the message carries its `style` so the Inbox draws the look the author picked.
- A host-rendered In-App preview spans the preview pane instead of the 400px panel width.
- Link fields (button, image, In-App action, Slack and Teams button, WhatsApp button) are single-line inputs, so a long URL scrolls sideways instead of wrapping.
- The In-App canvas header uses the Inbox tray icon the Inbox component draws beside its feed title.
- `useChannels` takes `rendersTabs`: only the instance that draws the channel tabs sets which channels an issue can reveal, so another `useChannels` with a longer list (a settings panel) no longer lets a reveal switch to a channel without a tab.
- `VariableInput` takes `field` to draw the filled box the ui-kit Input has; the In-App action URLs, the Slack and Teams button link and the WhatsApp button link use it, so those single-line link fields show as fields again.
