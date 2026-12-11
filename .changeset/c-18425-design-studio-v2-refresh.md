---
"@trycourier/react-designer": major
---

Visual refresh to the "design studio v2" look. No props, exports or behaviour change, but the editor looks different, so check any host styling that targets its internals.

- New default `Theme` values (zinc neutrals, blue selection accent, 8px radius). Custom `theme` objects keep working.
- Restyled channel tabs, blocks library, block settings panel (label-left rows), conditional rendering editor, floating text toolbar, block action rail, drag handle and selection outline.
- Phone, in-app and Slack frames restyled. The MS Teams canvas is unchanged.
- The dotted canvas background is gone.
- The email canvas no longer keeps a vertical scrollbar after its content shrinks (the issue gutter overlay was sized to its own previous height).
- `IPhoneFrame`, `SMSEditor` and `PushEditor` take `size="large"` for the design-size phone (640px wide, scaled lock screen, SMS bubble and push card). The default size is unchanged.
- `InboxEditor` takes `size="large"` for the design-size Inbox (600px card, "Inbox" header with filter, expand and overflow icons, 24px text and action).
- `Email` draws a loaded template's content on mount instead of waiting 100ms, so switching to the email channel no longer blanks the canvas.
