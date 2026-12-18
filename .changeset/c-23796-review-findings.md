---
"@trycourier/react-designer": patch
---

Template designer fixes:

- Revealing an issue no longer switches to a channel the editor can't show (one without a tab, such as a channel routing leaves out or one the designer doesn't support); requests no canvas can take are dropped.
- Clicking body text in Email, WhatsApp, Push or SMS, or a WhatsApp button, no longer saves the template when nothing was edited, and in every channel content stored with its keys in a different order no longer counts as an edit (including Email's subject sync on open).
- Tab on a control outside the canvas (channel tabs, toggles, buttons) moves focus as usual instead of selecting the next block, and Tab can leave a canvas that holds a single block.
- The drag preview is styled for hosts that use `styles.scoped.css`.
- Edge auto-scroll keeps working after the canvas unmounts in the middle of a drag.
- With several editors on the page, revealing an issue focuses the field in the editor that revealed it.
