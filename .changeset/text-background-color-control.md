---
"@trycourier/react-designer": minor
---

Add a Background color control to the email text toolbar, next to Text color. It sets a color behind the selected text, saved as `background_color` on the Elemental `string` or `link` run, which Courier's email rendering draws as `<span style="background-color:…">`. Pick one of the light presets or any hex color, or choose "none" to remove it. It works from the keyboard like Text color: Enter, Space or ArrowDown opens the picker with focus inside it, and picking closes it and returns focus to the button. It isn't offered inside a quote, which saves as markdown.

Every email editor shows the control; it isn't behind `emailFormattingEnabled`. Only the email canvas can author the field (including by paste); other channels don't render a run's background. It accepts a literal CSS color; a brand swatch is saved as the hex it stands for, and a pasted `transparent` background is ignored. A `background_color` already stored on a run loads, shows in the canvas, and is saved back whether or not the control is enabled.

`background_color` is added to the run types (`IsElementalTextContent`) and schema. The run-level `highlight` field is deprecated: it was never rendered, and a template that still carries it now loads with the background shown and saves it as `background_color`.
