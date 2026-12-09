---
"@trycourier/react-designer": patch
---

A push notification with a title and no body now raises a `push-empty-body` warning, in the base content and in each locale whose translated body is empty. The check follows the body the send builds: a button, image or divider counts as body, and an HTML block, which push leaves out, does not. It shows as a pill on the push canvas and in `collectTemplateIssues`, so a host's issue list picks it up. It is a warning, not a blocking issue: OneSignal rejects a push with no body, while FCM and APNs deliver the title alone. In the push preview, a long title now caps at three lines and scrolls inside itself, so the body field always stays visible under it.

`applyLocaleToContent` now drops a text node's base-language `elements` when the translation gives plain `content`, matching the send. Before, a rich text body translated as `""` still showed the base text in previews and in issue checks.
