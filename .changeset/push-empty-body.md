---
"@trycourier/react-designer": patch
---

A push notification with a title and no body text now raises a `push-empty-body` warning, in the base content and in each locale whose translated body is empty. It shows as a pill on the push canvas and in `collectTemplateIssues`, so a host's issue list picks it up. It is a warning, not a blocking issue: OneSignal rejects a push with no body, while FCM and APNs deliver the title alone. In the push preview, a long title now caps at three lines and scrolls inside itself, so the body field always stays visible under it.
