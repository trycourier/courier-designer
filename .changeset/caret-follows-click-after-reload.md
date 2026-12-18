---
"@trycourier/react-designer": patch
---

Editor clicks: clicking a paragraph or heading puts the caret where the click landed. Before, after a content reload (for example switching a WhatsApp header to Image and back to Text) the caret stayed at the end of the document, so typing in the header went to the body's last line.
