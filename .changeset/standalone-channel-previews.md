---
"@trycourier/react-designer": minor
---

Add read-only channel previews for hosts that only have a message's final content, drawn exactly as the editor's canvas draws them and with no `TemplateProvider` or template needed: `SMSPreview` (`text`) and `PushPreview` (`title`, `body`), which take the editor's phone `size` (including `"large"`); `SlackPreview` and `MSTeamsPreview` (`elements`, with `format` for Teams' Adaptive card), which take the channel's Elemental. `WhatsappPreview` now takes `size` and `className` too. Final values are drawn literally, so `{{…}}` stays text, and formatting a channel can't show is dropped rather than blanking the message. `IPhoneFrame` (and its `IPhoneFrameSize`), `SlackFrame` and `MSTeamsFrame` are exported, and `MSTeamsEditor` takes an optional `format` that overrides the template's.
