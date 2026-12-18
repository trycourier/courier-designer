---
"@trycourier/react-designer": minor
---

WhatsApp: `WhatsappEditor` and `WhatsappAuthenticationMessage` take a `size` prop. `size="large"` draws the design-size phone with WhatsApp's chat around the message: business header, date chip, Meta's notice, a tailed bubble with its time, and the composer. Template buttons now use WhatsApp's blue, and the dark theme uses WhatsApp's chat colours.

The WhatsApp channel's render props gain `clearSelection`, as Slack and Teams have, so a host can deselect on a click outside the blocks; it also clears a selected button. Selecting a button now drops the text block's selection.
