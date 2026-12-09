---
"@trycourier/react-designer": minor
---

`TemplateEditor` takes an `autofocus` prop. Set it to `false` and the channel editor no longer takes focus when it mounts, so an editor embedded in a larger page leaves the cursor, the scroll position and any field the user is already in alone. It defaults to `true`, so existing editors still focus themselves, and it is ignored when the editor is read-only. `Email` and `EmailEditor` take the same prop for hosts that compose the Email channel themselves, and the SMS, Push, Slack, Microsoft Teams and WhatsApp channels honour it too. With it off, an email made of a single block is also no longer selected on load, since selecting an HTML block opens its code editor, which takes focus.
