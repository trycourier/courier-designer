---
"@trycourier/react-designer": patch
---

With `autofocus={false}`, the email editor no longer clears the selected block 100 ms after it mounts. A block clicked straight after load stays selected, and its sidebar stays open.
