---
"@trycourier/react-designer": minor
---

Signal an image upload as a user edit once it is written. The editor measures an uploaded image (or an image URL typed in the sidebar) after it loads, so the write can land seconds after the click or drop that started it. It now dispatches `USER_EDIT_EVENT` (`"courier-designer:user-edit"`, exported) on `document` right after that write, so a host that saves only content changes following a user action saves the image even when it loads slowly.
