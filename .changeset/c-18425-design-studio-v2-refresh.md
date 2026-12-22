---
"@trycourier/react-designer": minor
---

Visual refresh to the "design studio v2" look. The editor looks different, so check any host styling that targets its internals. Prop, export and behaviour changes that came with it are listed in their own changesets.

- New default `Theme` values (zinc neutrals, blue selection accent, 8px radius). Custom `theme` objects keep working. Primary buttons draw `foreground` on `background`. When a custom theme's pair is too close to read (below 3:1, such as a white `background` under `colorScheme="dark"`), they fall back to white on blue, as before the refresh. The check reads hex, `rgb()`, `hsl()` and named colours; `oklch()`, `lab()`, `color-mix()` and `var(...)` values skip it. `primary` stays the header colour and is not used for buttons. The selection outline is the default blue for the colour scheme, not the theme's `accentForeground`.
- Restyled channel tabs, blocks library, block settings panel (label-left rows), conditional rendering editor, floating text toolbar, block action rail, drag handle and selection outline.
- Phone, in-app and Slack frames restyled. The MS Teams canvas is unchanged.
- The dotted canvas background is gone.
- The SMS bubble sits a little lower in the phone, so the floating variable button opens above it instead of over the character count.
- The email canvas no longer keeps a vertical scrollbar after its content shrinks (the issue gutter overlay was sized to its own previous height).
- `IPhoneFrame`, `SMSEditor` and `PushEditor` take `size="large"` for the design-size phone (640px wide, scaled lock screen, SMS bubble and push card). The default size is unchanged.
- `InboxEditor` takes `size="large"` for the design-size Inbox (600px card, "Inbox" header with filter, expand and overflow icons, 24px text and action).
- `Email` draws a loaded template's content on mount instead of waiting 100ms, so switching to the email channel no longer blanks the canvas.
