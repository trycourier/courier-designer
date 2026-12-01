---
"@trycourier/react-designer": patch
---

SMS and Push templates whose text carries formatting flags (`bold`, `italic`, `strikethrough`, `underline`) no longer open as a blank editor; the flags are dropped, matching those channels' plain-text delivery. The In-app editor now reads flagged body text as the markdown the backend delivers (`**bold**`, `_italic_`, `~~strike~~`) instead of plain text, so saving no longer strips that formatting from the send.
