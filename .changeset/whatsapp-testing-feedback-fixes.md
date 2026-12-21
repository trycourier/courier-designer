---
"@trycourier/react-designer": patch
---

WhatsApp testing feedback fixes:

- Canvas issues: the summary badge lines up with the first block that is drawn, so a WhatsApp template with an image header (which hides its header line) still shows its warnings badge beside the message.
- Block actions: the panel now sits in a `courier-actions-rail` wrapper that adds no box by default; WhatsApp turns it into a full-height rail so the buttons follow the scroll down a long body block instead of staying at its middle.
- WhatsApp authentication options: the code expiry and message lifetime fields save a valid value one second after typing stops, or as soon as the field loses focus or is removed, instead of on every keystroke. Out-of-range values are still never saved; the field keeps them with its error.
- Editor clicks: clicking a paragraph or heading puts the caret where the click landed. Before, after a content reload (for example switching a WhatsApp header to Image and back to Text) the caret stayed at the end of the document, so typing in the header went to the body's last line.
