---
"@trycourier/react-designer": patch
---

A push notification with a title and no body now raises a `push-empty-body` warning, in the base content and in each locale whose translated body is empty. The check follows the body the send builds: a button, image or divider counts as body, and an HTML block, which push leaves out, does not. It is a warning, not a blocking issue: OneSignal rejects a push with no body, while FCM and APNs deliver the title alone.

A push title longer than 60 characters, the top of the range the push docs recommend, now raises a `push-long-title` warning, for the base title and for each translated title. Phones show the collapsed title on one line and cut off the rest. Variables and comments are left out of the count, since a variable's value is unknown until the send, and a conditional title counts its longest branch, since only one branch renders.

Both warnings show as a pill on the push canvas and in `collectTemplateIssues`, so a host's issue list picks them up. In the push preview, a long title now caps at three lines and scrolls inside itself, so the body field always stays visible under it.

A push saved with only a title, and no body block, now opens with an empty body field under the title, so the "Write body text…" placeholder shows and the body can be filled in.
