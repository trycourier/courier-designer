---
"@trycourier/react-designer": minor
---

Email: a new `coverHeaderWhileLoading` prop lets a host's loading gate cover the toolbar too. While the loading overlay covers the whole editor, everything behind it is inert (no focus, Tab or typing reaches it), and the editor's autofocus waits until the overlay lifts.
