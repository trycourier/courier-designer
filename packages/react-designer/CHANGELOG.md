# @trycourier/react-designer

## 0.15.0

### Minor Changes

- a204953: Prop and behaviour changes that ship with the design studio v2 refresh:

  - `TemplateProvider` takes `renderBlockConditions`, which renders the body of each block's "Conditional rendering" section in place of the built-in condition editor, for hosts with their own condition builder. It reads and writes the block's `if` as is.
  - Email in code mode (raw HTML) now reports `rejected-variable` warnings for variables the host's validator rejects, in the base HTML and in each locale's HTML, as the visual editor already did.
  - The SMS editor shows the message's character count (variables count as written, `{{name}}`) instead of its segment count.
  - Tab and Shift+Tab move between blocks in the Slack, MS Teams, In-App, Push and WhatsApp canvases, as they already did in Email. Lists keep Tab for indenting and form fields keep their own Tab order. Escape clears the selection in all six (Push, In-App and WhatsApp had no Escape before), so the next Tab leaves the editor.

- a204953: Visual refresh to the "design studio v2" look. The editor looks different, so check any host styling that targets its internals. Prop, export and behaviour changes that came with it are listed in their own changesets.

  - New default `Theme` values (zinc neutrals, blue selection accent, 8px radius). Custom `theme` objects keep working. Primary buttons draw `foreground` on `background`. When a custom theme's pair is too close to read (below 3:1, such as a white `background` under `colorScheme="dark"`), they fall back to white on blue, as before the refresh. The check reads hex, `rgb()`, `hsl()` and named colours; `oklch()`, `lab()`, `color-mix()` and `var(...)` values skip it. `primary` stays the header colour and is not used for buttons. The selection outline is the default blue for the colour scheme, not the theme's `accentForeground`.
  - Restyled channel tabs, blocks library, block settings panel (label-left rows), conditional rendering editor, floating text toolbar, block action rail, drag handle and selection outline.
  - Phone, in-app and Slack frames restyled. The MS Teams canvas is unchanged.
  - The dotted canvas background is gone.
  - The SMS bubble sits a little lower in the phone, so the floating variable button opens above it instead of over the character count.
  - The email canvas no longer keeps a vertical scrollbar after its content shrinks (the issue gutter overlay was sized to its own previous height).
  - `IPhoneFrame`, `SMSEditor` and `PushEditor` take `size="large"` for the design-size phone (640px wide, scaled lock screen, SMS bubble and push card). The default size is unchanged.
  - `InboxEditor` takes `size="large"` for the design-size Inbox (600px card, "Inbox" header with filter, expand and overflow icons, 24px text and action).
  - `Email` draws a loaded template's content on mount instead of waiting 100ms, so switching to the email channel no longer blanks the canvas.

- a204953: Add `useFlushPendingEdits`, which writes every edit still waiting in an editor's debounce (email body and subject, sidebar forms) into the template content and returns that content. A host calls it before leaving the editor, so an edit typed just before navigating away reaches its save instead of being dropped when the editor unmounts.
- b0d1843: `RichTextEditor` keeps and edits conditional text. Documents can carry a `conditional` mark whose `data` attribute is the host's stored condition, kept as is. Pass `renderConditionEditor` to show a "Condition" button in the toolbar and render your own condition editor for the selected text. Conditional text has a dashed underline while the editor is editable. Typing, pasting or inserting in it, or right next to it, keeps the condition. Enter starts a line without it, and the arrow key pointing past the end of a line leaves it. Without the prop the toolbar is unchanged. An outside click now closes the toolbar right after one of its buttons was pressed, too.
- a204953: Signal an image upload as a user edit once it is written. The editor measures an uploaded image (or an image URL typed in the sidebar) after it loads, so the write can land seconds after the click or drop that started it. It now dispatches `USER_EDIT_EVENT` (`"courier-designer:user-edit"`, exported) on `document` right after that write, so a host that saves only content changes following a user action saves the image even when it loads slowly.
- a204953: New template issues, issue click-through and canvas selection exports.

  - Two new issue codes, both warnings: `push-too-large` (a push whose title and body pass APNs' 4 KB limit, base or translated) and `low-contrast-text` (text colour too close to the background it is drawn on). `useTemplateIssues` and `collectTemplateIssues` can now return them, and `HandlebarsIssueCode` includes them, so TypeScript code that maps every code (a `Record<HandlebarsIssueCode, …>` or an exhaustive `switch`) needs the two new cases. `collectTemplateIssues` takes an optional `brandColors` map so brand colour refs are judged for contrast; `TemplateIssue` has an optional `path` for issues on nested blocks.
  - Issue click-through: `useRevealTemplateIssue()(issue)` switches to the issue's channel, selects its block and focuses the input it is fixed in. `issueTarget(issue, content)` says where that is; a host tags its own inputs (subject, CC, …) with `data-issue-field` set to an `ISSUE_FIELD` value. Also exported: `revealTemplateIssueAtom`, `issueRevealRequestAtom`, `REVEAL_ISSUE_FIELD_EVENT`, and the `IssueFieldKey` and `IssueTarget` types.
  - `selectCanvasBlock` and `clearCanvasSelection` select or clear a block on the canvas from host code.
  - Types now exported: `ElementalCondition`, `ElementalConditionGroup`, `ElementalConditionExpression`, `ElementalConditionOperator`, `ElementalIfCondition`, `BlockConditionsRenderProps`, `RenderBlockConditions`, `LoadingRenderProps`, `RenderLoading`.
  - The In-App entry in `CHANNELS` is labelled "In-App" (was "In-app"). Code that matches channels by label should match by `value` instead.

- a204953: Email: a new `coverHeaderWhileLoading` prop lets a host's loading gate cover the toolbar too. While the loading overlay covers the whole editor, everything behind it is inert (no focus, Tab or typing reaches it), and the editor's autofocus waits until the overlay lifts.
- a204953: Add a `renderLoading` prop to `TemplateProvider`. When set, the editor's loading overlay renders it instead of the spinner, so a host can show a skeleton of its own layout while a template loads. It receives `coversHeader`, which says whether the overlay also covers the toolbar. The overlay keeps its position and lifetime; without the prop nothing changes.
- a204953: Add read-only channel previews for hosts that only have a message's final content, drawn exactly as the editor's canvas draws them and with no `TemplateProvider` or template needed: `SMSPreview` (`text`) and `PushPreview` (`title`, `body`), which take the editor's phone `size` (including `"large"`); `SlackPreview` and `MSTeamsPreview` (`elements`, with `format` for Teams' Adaptive card), which take the channel's Elemental. `WhatsappPreview` now takes `size` and `className` too. Final values are drawn literally, so `{{…}}` stays text, and formatting a channel can't show is dropped rather than blanking the message. `IPhoneFrame` (and its `IPhoneFrameSize`), `SlackFrame` and `MSTeamsFrame` are exported, and `MSTeamsEditor` takes an optional `format` that overrides the template's.
- a204953: WhatsApp: `WhatsappEditor` and `WhatsappAuthenticationMessage` take a `size` prop. `size="large"` draws the design-size phone with WhatsApp's chat around the message: business header, date chip, Meta's notice, a tailed bubble with its time, and the composer. Template buttons now use WhatsApp's blue, and the dark theme uses WhatsApp's chat colours.

  The WhatsApp channel's render props gain `clearSelection`, as Slack and Teams have, so a host can deselect on a click outside the blocks; it also clears a selected button. Selecting a button now drops the text block's selection.

### Patch Changes

- fe4c9ba: With `autofocus={false}`, the email editor no longer clears the selected block 100 ms after it mounts. A block clicked straight after load stays selected, and its sidebar stays open.
- a204953: Match the block panels and SMS bubble to the design: the List panel has a Loops section with help text, an Enabled Yes/No control and a Data path field (the stored loop path is unchanged); the HTML panel is titled "Custom code" with a full-width "Expand" button and a wider line-number gutter; an empty SMS bubble prompts "Write message...".
- a204953: Template designer fixes:

  - Revealing an issue no longer switches to a channel without a tab (one routing leaves out) or to `template`; requests no canvas can take are dropped. The tab list comes from the `useChannels` that passes `rendersTabs`; a host that draws its own tabs without it can reveal into any channel the editor draws.
  - Clicking body text in Email, WhatsApp, Push or SMS, or a WhatsApp button, no longer saves the template when nothing was edited, and in every channel content stored with its keys in a different order no longer counts as an edit (including Email's subject sync on open).
  - Tab on a control outside the canvas (channel tabs, toggles, buttons) moves focus as usual instead of selecting the next block, and Tab can leave a canvas that holds a single block.
  - The drag preview is styled for hosts that use `styles.scoped.css`.
  - Edge auto-scroll keeps working after the canvas unmounts in the middle of a drag.
  - With several editors on the page, revealing an issue focuses the field in the editor that revealed it, waiting for that editor's sidebar to render instead of taking another editor's field. Fields a host renders outside every editor (subject, HTML) are still found.
  - Block action buttons (clear formatting, duplicate, delete) have tooltips, and duplicate uses a copy-with-plus icon so it no longer reads as copy.
  - Dropping any block that holds text (a list, a button, a blockquote) puts the cursor in its text, as text and heading blocks already did.
  - The drag preview no longer shows square corners behind its rounded card in Chrome.
  - An empty text block in an editable canvas shows a dashed outline that turns to the focus colour on hover, so every channel shows where to type.
  - The built-in subject field takes the ui-kit input look with a focus ring.
  - The In-App preview header drops its filter and expand icons, and `InboxEditor` takes an optional `renderPreview` that, while read-only, renders the message (title, body, actions) in place of the built-in preview, so a host can show it in its real Inbox component.
  - The Email, Slack and MS Teams side panels drop their inner wrapper's horizontal padding, so panel content ends on the sidebar's own 12px keyline in every channel.
  - The design-size In-App canvas (`InboxEditor size="large"`) is now the 400px panel the Inbox component draws — its header, unread dot, "Now" time, title and body type and action buttons, in light and dark — instead of a phone outline, and stays editable inline.
  - While a host renders the preview through `renderPreview`, `InboxEditor` no longer draws its own frame around it, and each action in the message carries its `style` so the Inbox draws the look the author picked.
  - A host-rendered In-App preview spans the preview pane instead of the 400px panel width.
  - Link fields (button, image, In-App action, Slack and Teams button, WhatsApp button) are single-line inputs, so a long URL scrolls sideways instead of wrapping.
  - The In-App canvas header uses the Inbox tray icon the Inbox component draws beside its feed title.
  - `useChannels` takes `rendersTabs`: only the instance that draws the channel tabs sets which channels an issue can reveal, so another `useChannels` with a longer list (a settings panel) no longer lets a reveal switch to a channel without a tab.
  - `VariableInput` takes `field` to draw the filled box the ui-kit Input has; the In-App action URLs, the Slack and Teams button link and the WhatsApp button link use it, so those single-line link fields show as fields again.

- 7797640: A template can hold several blocks for the same channel when it is written through the API. The editor shows the first one, and now saves only that one: the others keep exactly what was stored. The channel's editor says so, and the Remove channel confirmation says how many blocks it deletes. An error in a block that isn't shown names that block, and carries its number in the new `TemplateIssue.block`. Hosts with their own confirmation can read the same text from the new `useRemovesSeveralBlocks` hook.
- a204953: Keep the empty image drop zone light on the email body when the host passes a dark `theme` object, and show the image block's Width setting once, under "Block layout".
- a204953: Opening an email template no longer flashes a selected block. The editor's own load-time caret (initial content and autofocus) used to select the first or last text block, showing its settings panel and floating text toolbar for about 100ms before a timer cleared it. Those selections are now ignored; a selection the user makes is handled as before.
- fef50ca: Show list-item translations in the localized preview. Studio saves an unformatted list-item translation as `content` on the locale, and the preview kept the item's English `elements`, so a French preview showed English bullets while the send was correct. The preview now swaps the translation into the item's text the same way the send does, keeping nested sub-lists, and a locale with `elements` still takes precedence.
- a204953: Clicking a block in the In-App, Slack or Teams editor no longer rewrites the template. Marking the clicked block as selected changes the document, and those channels re-converted it on every change, which stored plain Slack and Teams text in the rich shape and triggered a save without an edit. Updates that only mark the selection are now ignored, unless a content edit came before them (a host that debounces `onUpdate` may only pass that last update on).
- a204953: Smoother block drag and drop. The "Release here" slot opens and closes its height (a Teams button ghost its width), so the blocks around it slide instead of jumping, and its edge only flips once the pointer is clearly past a block's middle. After a drop the moved blocks slide into place and the dropped block shows a short ring. A picked-up block dims gently, and the canvas scrolls when a drag nears its top or bottom edge. With `prefers-reduced-motion: reduce` everything is instant, as before; auto-scroll stays.

  While a block is dragged, every block on the canvas shows a faint dashed frame, so you can see where one block ends and the next begins, and the block the drop lands on turns solid. The "Release here" slot lines up with those frames, and a Teams button ghost matches a button's frame.

- e299796: After Escape, Tab and Shift+Tab always leave the email canvas. They could be pulled back in when the way out passed an empty image's "Browse images" button, or went back past the text.
- 798fa2e: Alt+F10 now works while the text toolbar is hidden: it selects the block with the caret, so the toolbar shows, and moves focus to it. This includes straight after Escape. Picking a color with the mouse no longer closes the text or background color picker, so another color can be tried without opening it again.
- 7430910: WhatsApp testing feedback fixes:

  - Canvas issues: the summary badge lines up with the first block that is drawn, so a WhatsApp template with an image header (which hides its header line) still shows its warnings badge beside the message.
  - Block actions: the panel now sits in a `courier-actions-rail` wrapper that adds no box by default; WhatsApp turns it into a full-height rail so the buttons follow the scroll down a long body block instead of staying at its middle.
  - WhatsApp authentication options: the code expiry and message lifetime fields save a valid value one second after typing stops, or as soon as the field loses focus or is removed, instead of on every keystroke. Out-of-range values are still never saved; the field keeps them with its error.
  - Editor clicks: clicking a paragraph or heading puts the caret where the click landed. Before, after a content reload (for example switching a WhatsApp header to Image and back to Text) the caret stayed at the end of the document, so typing in the header went to the body's last line.

## 0.14.1

### Patch Changes

- 3d02d8e: A push notification with a title and no body now raises a `push-empty-body` warning, in the base content and in each locale whose translated body is empty. The check follows the body the send builds: a button, image or divider counts as body, and an HTML block, which push leaves out, does not. It is a warning, not a blocking issue: OneSignal rejects a push with no body, while FCM and APNs deliver the title alone.

  A push title longer than 60 characters, the top of the range the push docs recommend, now raises a `push-long-title` warning, for the base title and for each translated title. Phones show the collapsed title on one line and cut off the rest. Variables and comments are left out of the count, since a variable's value is unknown until the send, and a conditional title counts its longest branch, since only one branch renders.

  Both warnings show as a pill on the push canvas and in `collectTemplateIssues`, so a host's issue list picks them up. In the push preview, a long title now caps at three lines and scrolls inside itself, so the body field always stays visible under it.

  A push saved with only a title, and no body block, now opens with an empty body field under the title, so the "Write body text…" placeholder shows and the body can be filled in.

- f07a760: HTML blocks are sanitized before they are drawn on the canvas, matching what the renderer sends. Clicking a link or submitting a form inside an HTML block no longer navigates the editor.

## 0.14.0

### Minor Changes

- 2605f6d: Add a Background color control to the email text toolbar, next to Text color. It sets a color behind the selected text, saved as `background_color` on the Elemental `string` or `link` run, which Courier's email rendering draws as `<span style="background-color:…">`. Pick one of the light presets or any hex color, or choose "none" to remove it. It works from the keyboard like Text color: Enter, Space or ArrowDown opens the picker with focus inside it, and picking closes it and returns focus to the button. It isn't offered inside a quote, which saves as markdown.

  Every email editor shows the control; it isn't behind `emailFormattingEnabled`. Only the email canvas can author the field (including by paste); other channels don't render a run's background. It accepts a literal CSS color; a brand swatch is saved as the hex it stands for, and a pasted `transparent` background is ignored. A `background_color` already stored on a run loads, shows in the canvas, and is saved back whether or not the control is enabled.

  `background_color` is added to the run types (`IsElementalTextContent`) and schema. The run-level `highlight` field is deprecated: it was never rendered, and a template that still carries it now loads with the background shown and saves it as `background_color`.

### Patch Changes

- 515cbac: The Text color button in the text toolbar now shows the letter "A" over a bar of the current text color, like a doc editor's text color button, instead of a filled circle. The letter keeps the toolbar's own color, so it stays readable whatever color is picked, and the bar has a faint outline so white and near-black colors are visible on light and dark toolbars. With no color set, the bar shows the default text color. The button's name, tooltip and keyboard behavior are unchanged.

## 0.13.0

### Minor Changes

- 02d72a1: New opt-in stylesheet, `@trycourier/react-designer/styles.scoped.css`, for hosts that embed the designer beside their own UI. It has the same rules as `styles.css`, but each one applies only inside the designer's root element and the tooltips, popovers and menus it opens, which now carry a `data-courier-portal` attribute. The reset, the `--tw-*` defaults and the editor's element rules no longer restyle the host's headings, buttons, form fields, other Tiptap editors, or its own tooltips and popovers. The scope is added with `:where()`, so the host's own rules still win. Its keyframes are renamed with a `courier-` prefix, so a host's own `fadeIn` or `pop` keeps working. With it, the designer uses its own font rather than inheriting the page's, and any exported component rendered on its own, outside `TemplateEditor` or `BrandEditor` (for example `VariableInput`, `TranslationEditor`, `PreviewPanel`, `TextMenu` or a sidebar), needs a `theme-container` ancestor. `styles.css` is unchanged, so existing integrations see no difference.
- 096638e: `TemplateEditor` takes an `autofocus` prop. Set it to `false` and the channel editor no longer takes focus when it mounts, so an editor embedded in a larger page leaves the cursor, the scroll position and any field the user is already in alone. It defaults to `true`, so existing editors still focus themselves, and it is ignored when the editor is read-only. `Email` and `EmailEditor` take the same prop for hosts that compose the Email channel themselves, and the SMS, Push, Slack, Microsoft Teams and WhatsApp channels honour it too. With it off, an email made of a single block is also no longer selected on load, since selecting an HTML block opens its code editor, which takes focus.

### Patch Changes

- 5415822: The text formatting toolbar can now be used from the keyboard. It is a named `toolbar`: Alt+F10 moves to it from the editor, arrow keys, Home and End move between its controls, and Escape returns to the editor with the selection intact. Every button, the text size and colour controls, the colour swatches, the reset button, the hex field and the link field have accessible names, the formatting toggles report whether they are on, and a control focused from the keyboard shows a focus ring. A command run from the toolbar with the keyboard keeps focus there instead of jumping back into the editor. Clicking still returns focus to the editor, as before. The colour picker opened from the keyboard takes focus, and choosing a swatch with Enter or Space applies it, closes the picker and returns to its button. Saving or removing a link returns focus to the editor at once. Typing the current colour in a different case is no longer a change. The canvas's own Escape and Tab shortcuts no longer act on keys pressed in the toolbar, its popovers, or the host page outside the designer, including when the designer sits inside a shadow root. A content sync no longer replaces the document while focus is in the toolbar.

## 0.12.1

### Patch Changes

- 30002ad: SMS and Push templates whose text carries formatting flags (`bold`, `italic`, `strikethrough`, `underline`) no longer open as a blank editor; the flags are dropped, matching those channels' plain-text delivery. The In-app editor now reads flagged body text as the markdown the backend delivers (`**bold**`, `_italic_`, `~~strike~~`) instead of plain text, so saving no longer strips that formatting from the send.
- b8d980e: The email editor no longer overflows the stack when the selection covers a document made only of empty paragraphs. Assigning a paragraph id is now marked so Tiptap's clear-document step leaves it alone, and it stays out of the undo history. Node views also no longer throw during render when ProseMirror has already dropped their node: `safeGetPos` and `safeGetNodeAtPos` return `null` for a `getPos()` that throws, and the list and variable node views read their position through them.

## 0.12.0

### Minor Changes

- f94846c: WhatsApp authentication templates: `TemplateEditor` takes `whatsappAuthentication` (settings and `onChange`), and then shows WhatsApp's own message read-only in the phone with its options (security sentence, code expiry, message lifetime) in the sidebar.
- 9ce4a93: Add a message format to the MS Teams channel, and the Button block for its Adaptive card format.

  The Teams channel node gains `message_format: "text" | "adaptive_card"`. A template without it is "text", which is how Teams messages are delivered today: markdown, with any action as a link. "adaptive_card" sends one Adaptive Card with the text and a row of buttons. Hosts switch it with `useMSTeamsFormat`, which also reports why a switch is blocked. A format the template's blocks can't show is disabled with the reason: buttons block Text, and dividers, quotes and headings block Adaptive card.

  In an Adaptive card a button without a link is flagged as a warning in the issue gutter (`msteams-button-no-link`) and drawn with a dotted border, since Teams only sends buttons that open a link. Each format greys out the sidebar blocks it can't show, with a tooltip on how to enable them: Button in Text, Divider in Adaptive card. In Adaptive card the quote and heading options are disabled in the text menu, a quote or heading made any other way (the `> ` and `# ` input rules, Mod-Shift-b) becomes a plain paragraph (`MSTeamsCardTextOnly`), dividers and images (inline ones too) are dropped however they arrive (paste, a dropped image file, the `---` rule), images also block switching into it, and buttons stay in one row after every other block — the document keeps them last, so a drop lands where its indicator shows. In Text, a button already in the template is drawn as the link it is delivered as, and pasted buttons are dropped. Teams buttons use the label + link form, with bold/italic hidden on the label.

  Teams buttons are dragged by the whole button rather than a grip, selected with a ring that hugs the button, with their duplicate/delete toolbar below it; their label and link (with its link-tracking switch) are edited only in the sidebar, and typing, Enter or deleting with the caret in a button's label does nothing (`MSTeamsButtonLabelLock`) (the button's own text isn't editable in place). Dragging a button along the row drops it before or after the hovered button, by the half under the pointer, and the row previews the new order while dragging (the dragged button leaves its slot and a ghost with its label, sized like a button, takes the new one); dragged off the row it stays where it was, and a new button from the sidebar dropped anywhere else in the message ends the row. In an Adaptive card, pasted quotes become plain text (a quote inside a quote too), and `MessagingChannelPaste` gains `unwrapNodeTypes` for this. Reordering the row keeps the caret in the block it was in. `DropRules` gains `wholeDragTypes` for this, and `trailingTypes` (block types kept in a trailing row; a preset such as `button:primary` counts as its block type) and `setTrailingTypes`. The MS Teams frame now looks like a current Teams channel post, with a skeleton reply-in-thread footer. New exports: `useMSTeamsFormat`, `getMSTeamsFormat`, `useMSTeamsSidebarHasDetails`; `MSTeamsRenderProps` gains an optional `setSelectedNode`. In an Adaptive card the row shows the first 6 buttons, as Teams does, and the rest under a "…" chip. Its menu selects a button (with its duplicate and delete; read-only when the editor isn't editable, even without the `readOnly` prop), reorders them by dragging, and drags one into the row (read-only, it only lists them); the menu opens for every button drag, staying where it opened while the row reflows, so a button can be dropped at a place in it: its placeholder takes the menu row under the pointer. While dragging, the row and the menu together preview the result: a button leaving the row for the menu pulls the first one under "…" up into the row, and one dropped into a full row pushes its 6th under "…". Over the chip's place a button lands after the 6th. Where a dragged button lands is read off the row laid out without its ghost, and the ghost is a row item of its own, so it shows the line the button lands on and doesn't flicker as it moves the row. `DropRules` gains `layoutTrailingDrop` and `currentSourceId` for this.

- d2b1124: Add the Jsonnet block to the MS Teams channel, matching Slack's, and offer it on both channels unconditionally.

  `TemplateProvider`'s `slackJsonnetEnabled` prop is removed: the Jsonnet block is now always in the Slack and MS Teams sidebars. Hosts that passed it should drop the prop. On Teams the starter dropdown and the inserted default are Adaptive Card templates, since the backend only sends a top-level `type: "AdaptiveCard"` object and the Slack Block Kit starters would render nothing there.

  Also raises the `handlebars` floor to `^4.7.10`, matching the security patch hosts already apply.

- a616c16: Export `WhatsappPreview`: a WhatsApp message drawn read-only in the editor's phone from its `whatsapp` channel elements, for hosts that show a sent message outside the editor.

### Patch Changes

- 9188bb6: Keep the In-app editor from opening blank when its heading or body contains markdown (`**bold**`, `_italic_`, …). The markers now stay as literal text, as they already do for SMS and Push, instead of becoming marks the In-app editor's schema rejects.

  The In-app editor and its preview also render that markdown the way the Inbox does: bold, italic and strikethrough are shown formatted, and the markers appear only while the caret is on the span. The stored text is unchanged.

- bacb128: The List loop's Data path no longer flags valid `profile.*`, `refs.*` and `$.item` sources as "Path must start with data." — Studio now accepts every root the send renderer evaluates. The sample-data "Path not found" / "non-array value" warning is also dropped from the sidebar; that data-dependent check belongs in Preview & Test, not the design surface.

  A blocking loop error now pins to its block on the canvas instead of only counting in the host's "errors blocking publish" list: `loop` and `if` issues gain a canvas home, and a plain-path loop whose root the send never provides (e.g. `info.items`) is now a blocking template issue, matching the sidebar's red state.

- 0f25ae6: Upgrade to Zod 4.6.6 or later and migrate Elemental and editor form validation to the Zod 4 API.
- eee0a86: The WhatsApp header image picker takes only JPEG and PNG, which is all Meta accepts for an image header. A dropped or chosen file of any other type is refused with "WhatsApp header images must be JPEG or PNG." instead of being ignored or uploaded. `ImageBlockComponent` gains optional `allowedTypes` and `onFileRejected` props; the email image block keeps the types it accepts.

## 0.11.0

### Minor Changes

- 9ee3f18: Add opt-ins for channels with a fixed layout: a `DropRules` editor extension that keeps the first block first and limits which sidebar blocks an editor takes, enforced on every drop and move; a `toChannelElements` option on the drag hook so a drop saves the channel's whole element list; and a `screenClassName` on `IPhoneFrame`, whose status icons now follow the text colour so they stay visible in dark mode. The Elemental meta element also accepts an `image` link. Channels that don't opt in are unchanged.
- 8eb0f4c: Add a WhatsApp channel editor: a header (text or image, saved as `meta.title` or `meta.image`), a body of text, lists and quotes with bold, italic and strikethrough, and up to two URL buttons, laid out as WhatsApp draws a template message. It appears only when the host names `whatsapp` in `routing.channels`.
- 4da3554: Templates created in the editor are now saved with `scope: "strict"`, so `{{data.x}}` and `{{tenant.x}}` render on send the way the editor previews them instead of coming out blank. [C-21456]

  **Behaviour change for new templates.** A bare `{{x}}` (which the editor already flags with "use `data.x`") now renders blank in a newly created template, and a payload that wraps variables twice (`data: { data: { … } }`) no longer fills `{{data.x}}`. Templates that already have content keep the scope they were saved with; opening or editing them does not change it.

  If one send path serves both old and new templates, send `data: { ...vars, data: vars }`, which renders the same in both. Hosts that need new templates to keep the legacy behaviour can pass `defaultScope="default"` to `TemplateEditor`.

### Patch Changes

- 2ffc43f: Standalone `<BrandProvider><BrandEditor/>` no longer overwrites a brand with defaults. The editor filled its form before the brand loaded and never refilled it, and the footer editor's own setup update replaced the loaded footer with an empty one, so the first edit auto-saved default colors, an empty header and logo, empty social links and a blank footer over the brand's draft. The form and footer are now filled from the loaded brand, and auto-save starts only after that. Until then the canvas and sidebar show a loader instead of inputs, so nothing can be edited mid-load; a failed load says so instead of spinning, and no longer refetches in a loop. The brand query no longer requests a template when there is none (which errored), and `BrandProvider` now shows load and save errors as toasts. [C-21459]
- c77fcef: Brand editor: the "Manage Preferences" footer toggle now writes `{$.urls.preferences}` instead of `{{urls.preferences}}`, which brand footers never resolved and shipped as a dead link. The toggle also recognises existing preferences links in either brace form, and turning it on or off replaces a legacy `{{urls.preferences}}` link instead of leaving it behind. Footer variables and link hrefs are now saved in the single-brace `{path}` form brand footers render, and `{path}` loads back as a variable chip. [C-21458]
- 3fd87d4: Put the `ChannelType` union back on one line so `lint:src`, and with it the package build, passes again. No behaviour change.
- 7498e1d: The In-app editor keeps the body's translations when it saves; any edit used to drop them while the title and button kept theirs.
- bc941e7: Adds `Select` to the UI kit: the designer's standard dropdown for picking one value from a short list, drawn like the sidebar's existing font picker. The In-app sidebar now uses it for each button's style, labelled "Button style", in place of the 2×2 tile picker. The four options and the values they save are unchanged.
- 9168a1a: SMS and Push editors no longer open blank when a text block contains markdown such as `**bold**`; the markers stay as literal text.
- 675e882: Opening an SMS or Push template no longer auto-saves an empty body. The editor mounted with an empty placeholder while the template loaded, and its setup update queued that empty content as an auto-save, which replaced the draft's SMS or Push text once loading finished. SMS and Push now ignore editor updates until the template has loaded, as Email already did. [C-21461]
- 0c2dcc7: A `var`/`inline-var` path with an array index, such as `{{var "tokens.expo[0].status"}}`, is now listed as a template variable and resolves in preview; it used to be treated as malformed although the send prints it.

## 0.10.0

### Minor Changes

- 3efea89: Let a template's email Frame follow the brand's padding.

  `padding` on the email channel node can now carry `{brand.email.padding.vertical}` / `{brand.email.padding.horizontal}` refs, which the renderer resolves from the brand's `settings.email.padding` (20px per axis when the brand sets none). The Frame inputs show what those refs resolve to and track a brand change live, and a new email channel is seeded with the linked value when the brand has a padding of its own — existing templates keep whatever they already have.

  Editing either Frame input writes literals for both axes, so a linked Frame unlinks as a whole rather than leaving one axis tracking the brand.

- 9ac9705: Add first-class Handlebars support across the designer.

  Handlebars is now something the editor understands rather than text it mangles.
  Previously, typing `{{` opened an empty variable chip: right for `{{data.name}}`, wrong
  for everything else, because the characters that followed a `{{#if}}` or a helper call
  landed beside the chip, the empty chip was dropped on blur, and the author was left with
  `#if x}}` — saved. A template authored through the API fared no better: every expression
  that was not a plain variable came back flagged as a malformed variable.

  **Authoring.** Any expression that is not a variable reference now lives on its own
  node that re-emits the occurrence byte for byte, so a template written through the API
  round-trips unchanged and one written in the editor survives a save. Typing `{{`
  offers variables and helpers, each with its parameters; picking a block helper inserts
  a balanced pair. Expressions are editable in place, with a signature hint marking the
  argument under the caret.

  **Validation.** Helper names, their signatures and the operator vocabularies of
  `condition` and `filter` are mirrored from the renderer, so the editor flags what would
  genuinely fail at send — a syntax error the compiler would reject, an unknown helper
  wherever it is called, a block helper written as a plain mustache, a call short of the
  arguments it needs or carrying more than the helper reads, a literal the renderer
  refuses, unbalanced blocks, an expression that cannot resolve under the workspace's
  variable scope — and stays quiet about the rest, including everything that depends on
  the data rather than the template. Variables
  used inside a helper are validated, listed and offered a value exactly as standalone
  ones are, including the quoted path of a `{{var "tenant.name"}}`, which the renderer
  resolves like a legacy single-brace variable, and references an enclosing block supplies (`@index`, `this.qty`, `$.item.*`)
  are never put to a host's validator, which cannot know them. A bare name is the block's
  own only inside `{{#each}}` or `{{#with}}`, which rebase the context — inside `{{#if}}` it
  still reads at the root, so the host judges it — and a block left unclosed in one element
  no longer puts the elements after it in scope. An issue is drawn in the canvas
  gutter beside the block it is about, on every channel, red where the send fails and amber
  where it only renders wrong, with every issue for that block on hover. The pills measure from the visible frame rather than the
  editor element — a host can nominate one with `data-issue-gutter-edge` — sit on the
  block's first line, and are counted at the edge when a scrolling canvas has clipped the
  block they belong to. SMS and Push, whose canvas is a single
  text box, get one pill for the whole box rather than one per block: it carries the counts,
  stays put as the box scrolls, and its tooltip names the line each issue is on and takes
  you there. An In-app button's label and link are
  reported and drawn on the row the canvas shows, both buttons of a pair on the one row it
  merges them into. A button's label is the same control wherever it is edited: a label
  typed in the In-app sidebar reaches the canvas, one typed on the canvas reaches the
  sidebar, and the expressions and variables in it draw as the same chips, with the same
  verdicts, on both. Nothing is
  left
  unshown: where a canvas draws no block for an element — the In-app canvas keeps one body
  paragraph, and only Push and In-app draw the title — the issue is pinned to the nearest
  block above it. `useTemplateIssues()` exposes
  every issue in the document, across channels and locales — including the names a
  host's own validator turns down, so one list feeds both the canvas pills and a host's
  count and the two cannot disagree — with a severity that follows
  the renderer: gate a send or a publish on `severity === "blocking"`. It fails open, so a
  fault can only ever leave a button enabled. `issuesWithoutCanvasHome()` returns the ones
  the canvas cannot place — another channel, a locale, a `raw` field, the subject — so a
  host's own list can show those and not repeat what the gutter already says.

  **Preview.** The new `variableViewMode` prop renders each field through Handlebars
  against the test event's data, so both branches of a conditional can be checked without
  sending. It implies `readOnly` — rendered output is never written back over a template. Where the
  send would drop a subject or title outright, because a placeholder in it has no value,
  the preview shows that emptiness and names the placeholders responsible rather than
  leaving a silent blank.
  The preview is built to match the send rather than to look plausible: it runs the
  renderer's own helper behaviour, resolves paths under the same variable scope, keeps the
  send's distinction between a body rendered once and a title rendered twice, and fails
  where a send would fail instead of quietly rendering something the reader will never
  see. Helpers that depend on send-time context — translation catalogues, link tracking,
  partials — are marked as approximate rather than guessed at.

  **For hosts embedding the editor**, the pieces behind all of this are exported: the
  segmentation and classification layer (`segmentText`, `classifyExpression`,
  `scanHandlebars`, the variable rules, `variableReferencesIn`), renderers for fields
  outside the editor (`renderElementalPreview`, `renderHandlebarsPreview`,
  `renderTitlePreview`, `renderVariablesInHtmlString`, `renderVariablesInTextString`,
  `useHandlebarsPreviewData`), and `chip-styles.css` — the chip rules alone, with no
  Tailwind preflight, for injecting into a preview `iframe` where the full stylesheet
  would restyle the customer's email.

  Also fixes the CJS bundle throwing on import, and adds opt-in tracing for the preview
  path behind `window.__COURIER_DEBUG_HANDLEBARS_PREVIEW__` or
  `localStorage["courier:debug-handlebars-preview"]`.

  One editing constraint worth knowing: a text block whose block helper spans several
  formatting runs is saved as a single markdown string, because the renderer compiles each
  part on its own and the split shape fails the send. Bold, italic, strike, underline and
  links survive that as markdown; colour and size marks inside such a block do not.

- 60b4d22: Add a Jsonnet block to the Slack channel, matching the v1 designer.

  The block holds raw Jsonnet that the backend compiles into Slack Block Kit, so it covers the payloads the WYSIWYG blocks cannot express. It is edited in the sidebar with a Monaco editor — Monaco ships no Jsonnet grammar, so one is registered, ported from the v1 designer's CodeMirror mode — alongside the same five starter templates v1 offered and the shared conditions section. The canvas shows a summary card rather than the code, since Jsonnet compiles against send data the editor does not have; preview modes say as much instead of pretending to render it.

  Hosts opt in through `TemplateProvider`'s new `slackJsonnetEnabled` prop, which gates the sidebar block only. The Elemental converters always read and write `jsonnet` elements, so a host with the flag off round-trips a block created by a host with it on instead of dropping it.

  The card sits 6px inside the selection outline on all four sides while its content stays on the text column of the surrounding blocks, and `node-jsonnet` joins the three `styles.css` allow-lists that govern drag-handle visibility — without them the handle showed in preview mode and never hid while editing.

### Patch Changes

- 661c9be: Tell the user why an HTML block edit wasn't saved. The HTML block's code editor
  already refused to save code that failed validation, but it did so silently: the
  editor kept showing the pasted code while the block kept its previous HTML, so
  leaving the block (for example, to open the preview) and coming back looked like
  the content had been wiped.

  The sidebar now shows the reasons under the code editor, as the `code` field's form error (the same `FormMessage` every other sidebar field uses). After an edit it says
  the block keeps its last valid HTML; for a block whose stored HTML is already
  invalid it says edits won't save until that's fixed. Outlook conditional comments
  (`<!--[if mso]>` … `<![endif]-->`) save as written, including the
  `<!--[if !mso]><!-->` form that used to be dropped silently. Because the send currently
  strips HTML comments, an HTML block that uses them gets a warning (never an error) in the
  sidebar, in the canvas gutter and in `collectTemplateIssues`, as
  `outlook-conditional-stripped`: the email still delivers, but Outlook gets the same markup
  as other clients. HTML and handlebars comments no longer count toward the bracket and tag
  checks, so a `->` or a commented-out table inside a comment no longer blocks the
  save. `MonacoCodeEditor` gains an optional `onValidationErrors(errors, { edited })`
  callback that receives those reasons.

- 9c9b0e6: Resolve variables written inside HTML blocks. `{{data.x}}` in an HTML block now
  appears in the template's used-variable list (so it can be filled in Preview &
  Test) and renders as a variable chip, or as its value in WYSIWYG mode, instead
  of staying literal. Handlebars helpers, loop-scoped refs (`{{this.x}}`, `{{$.x}}`)
  and triple-brace escapes are left untouched, since only the backend evaluates them.
- 9ff58dc: Show an `img` placed inside a text element's `elements` inline with the surrounding text, and keep it on save instead of dropping it.
- 028aea9: Accept handlebars partial blocks (`{{#> name}}…{{/name}}`), which brand snippets use. They were read as a block helper named `>`, flagged as an unknown helper and a mismatched close, and blocked Publish and Send on templates that render. Partial names are not checked — they resolve at send time.
- 6c72f82: Stop the localization editor from blanking content that carries a mark its toolbar
  hides. Headings (H1/H2/H3) hide the bold button, and SMS, push, inbox and the
  raw/meta/action fields hide every formatting button — but those toolbar settings were
  also removing the marks from the editor's schema. Existing content carrying a hidden
  mark could then not be parsed at all, so the field rendered blank instead of showing
  the text.

  This was not only cosmetic: translating read back the blank editor and committed it
  over the real source content, dropping the locale entry. Every mark now stays in the
  schema and the toolbar settings only decide which buttons appear, so a bolded heading
  or an inbox field with a link opens and translates with its content intact.

## 0.9.1

### Patch Changes

- fee0e26: Save the Inbox Outlined button as `style: "secondary"` instead of `link`

  Elemental's `action.style` had no value meaning "outlined", so Outlined was encoded as `link`
  carrying a sentinel color pair. Downstream that reads as a link, and the live Inbox rendered an
  underlined phrase where the author had configured a button.

  Outlined now saves as `secondary`. Templates saved under the old encoding still open correctly —
  `link` plus the outlined sentinel background is still read as Outlined — and re-saving migrates
  them.

- cc1dae2: Draw the Inbox actions the way the kit draws them now

  `button` stays the filled one it has always been, the kit's `primary`. What moved
  is `secondary`: it used to carry the same shadow as a filled button, and now it
  is flat, which is what tells the outline apart from the button it sits beside.
  Its edge is a gray you can actually see rather than the divider hairline, pitched
  per mode because one value cannot read the same on both faces.

  The canvas is a preview of `CourierButton`, so it follows. `tertiary` and `link`
  are unchanged.

  `inboxActionLooks.test.ts` reads the stylesheet and pins all four against the
  transcribed kit palette. The values have to be copied here — the kit ships to the
  browser and this stylesheet is built here — and a transcription drifts quietly;
  this is what makes the drift loud.

- 33da56b: Always left align an Inbox action, and paint the preview's overflow menu the right color

  An Inbox action turned the `align` it carried into auto-margins, so an action saved with
  `align: "center"` — or one built by a path that defaulted to it — drew centered on the canvas.
  The Inbox lays its actions out in a left-aligned flex row and offers no way to move them, so
  that was a position the Inbox could never reproduce. The action is now always left aligned and
  ignores `align` entirely, in preview mode too, where the link wrapper carried it as well.

  The preview header's overflow menu was also still painting `--ring` — `#0085FF` in dark — rather
  than the Inbox's own icon color. `MoreMenuIcon` handed its color to `Path` as a raw `fill` prop,
  and `Path` only skips its `courier-fill-ring` class when it is given a `color`; the class then
  outranked the `fill` attribute. It now passes `color`, so the icon rests at `black[500]` in light
  and `white[500]` in dark, as the Inbox draws it.

- c397d55: Show only the overflow menu in the Inbox preview header, in the Inbox's own color

  The preview header carried a filter and an expand control alongside the overflow menu. Neither
  does anything here — there is nothing to filter and nowhere to expand to — and a control that
  cannot be operated reads as broken rather than as a preview. Only the overflow menu remains.

  It also now rests at the color the Inbox draws its own overflow icon in: `black[500]` in light
  and `white[500]` in dark, from `inbox.header.actions.button.icon.color`. It had been a fixed
  `#737373` in both, which meant the preview's header disagreed with the header it previews in one
  mode or the other.

- 941635b: Name the Inbox button styles what Elemental calls them, and save nothing but the style

  The Inbox sidebar showed a two-way Filled/Outlined toggle over a private vocabulary that was
  translated to Elemental on the way out — a look-shaped name over a value the renderers never
  knew by that name. It now offers all four styles Elemental carries, named Primary, Secondary,
  Tertiary and Link under a "Style" label, the same names the studio's own action toolbar uses.
  `tertiary` was already rendered everywhere and had no way to be chosen here.

  **An Inbox action now saves its style and nothing else.** No fill, no label color, no radius, no
  border, no padding. There is no UI to set any of them, so every one of those values was a default
  the node happened to hold — the email button's `#0085FF` fill, its 8px/16px padding — written into
  the template as though an author had chosen it. Worse, a value in the template outranks the theme
  an integrator sets, so those accidental defaults beat the theme they had configured. Enabling the
  second button was the clearest symptom: the row's schema defaulted both buttons to `#000000` on
  `#000000`, and the pair went out black-on-black.

  With the colors gone, the Inbox renders its own — per style and per light/dark mode — and an
  integrator's theme is what decides how these look.

  **The canvas previews exactly that.** The four looks are `CourierButtonVariants` transcribed, so
  what the designer draws is what `@trycourier/courier-ui-inbox` draws: `#171717` ink on `#FFFFFF`,
  4px radius, 14px/500, 6px 10px padding, an 8px row gap, and a link that rests at the link color
  rather than at body ink. A lone action and a pair are now spaced and sized identically, so
  toggling the second button no longer moves the first.

  **Inbox only.** Inbox actions are their own node rather than a borrowed email button, which is
  what let the email button's defaults reach them in the first place. Email, SMS and Push are
  untouched and still save the colors, padding and radius their authors give them.

  Templates saved under the old encoding — `link` plus a white background — still open as
  outlined, and re-saving migrates them.

- ace2d6d: Default the email background colour to `#F5F5F5`, matching the backend renderer.

  The editor's default was `#FAF8F6` while the `line` email template renders `{{default @pageBackgroundColor "#f5f5f5"}}`. Because a missing `background_color` is back-filled onto the email channel node when a template is opened, that mismatch quietly repainted templates with a colour the renderer would never have produced on its own. Templates that were already back-filled keep the colour they were given; only ones that still have no `background_color` pick up the corrected default.

## 0.9.0

### Minor Changes

- d6e83de: Make column drag-and-drop deterministic so a block dropped over a cell always lands in the highlighted cell instead of before the column, and allow dropping blocks into the gap between two stacked columns.
- 7ac7ae8: `EmailChannel`'s `isLoading` prop is now honoured, OR-ed with the editor's own template loading state. It was declared on `EmailProps` but never read — it reached `MainLayout` only by falling through the rest-spread, which meant it _replaced_ the editor's loading state instead of adding to it, so `isLoading={false}` could clear a genuine template load.

  This is a behaviour change on a published, typed prop: anyone relying on `isLoading={false}` to suppress the editor's own loading overlay loses that. The old semantics were accidental and undocumented, so this is a `minor` rather than a `major`, but it is not a no-op for existing callers.

  The prop now lets a host hold the loading overlay up while it resolves data the canvas depends on. Studio uses it for the brand: the template read always finishes first, so the email preview briefly showed no background colour and no content background colour before the brand arrived.

  The Text section's base font size and line spacing inputs are seeded with the renderer's own base metrics (`14px` / `18px`, the elemental plain-text tier the document base applies to) when the properties are unset, instead of rendering empty — matching how the Frame inputs behave. The stored value is untouched: clearing a field still removes the property, and the section's "Reset to default" link remains the only signal distinguishing unset from explicitly set to the default.

  The email Frame's default vertical inset is `20px`, not `0`. The renderer's `line` template — the default for every template authored here — emits a 20px top column and a 20px bottom spacer on the no-logo/no-footer path that a brandless template always takes, so a Frame showing `0` for unset `padding` understated the sent email by 20px per side.

  The email canvas is exempt from preview/read-only mode's `.courier-editor-main .ProseMirror { py-5 }`, which used to add 20px per side in Preview & Test and the version-comparison panes regardless of the authored Frame value. Slack, MSTeams and the brand editor have no Frame of their own and keep that padding.

  `MainLayout` gains `preserveHeaderWhileLoading` (default `false`), which starts the loading overlay below the toolbar instead of covering it. `Email` passes it only when the gate is the host's rather than its own template read: during the editor's own load the toolbar has nothing real to show — the title reads "Untitled", the brand and routing dropdowns are empty, every button is live — so covering it is the honest state. Once loaded, a host-held gate leaves the channel tabs, Publish button and brand selector usable, which matters because the overlay would otherwise take away the very control that triggered it.

  `TemplateEditor` no longer forwards its own loading state into this prop. It fed `EmailLayout` the same `isTemplateLoadingAtom` value `Email` already reads, so the forwarding was redundant once the prop was OR-ed — and it left the host gate permanently occupied on that path.

  `TemplateProvider` gains `emailFormattingEnabled`, which **defaults to `false`** — these controls are opt-in. Turn it on to offer every control that authors one of the new formatting properties — document body padding and base font size / line spacing, the per-block font size and line spacing fields, and the inline font-size button. They write Elemental the renderer has to understand, so a host on a backend without that support would otherwise offer controls whose values are silently dropped on send. That risk is why this defaults off, unlike the older `linkTrackingEnabled`, which merely toggles an affordance.

- 7ac7ae8: Expose the new legacy-Elemental email formatting properties as authoring controls: document-level body `padding`, base `font_size` and `line_height` on the email channel node; `font_size` / `line_height` on text, quote and list blocks; `font_size` on action buttons; and a per-run inline `font_size` via a new `fontSize` mark. The cascade matches the renderer — inline mark, then block, then document base, then the tier preset — with the document base skipping heading and subtext tiers.

  The "Email styles" tab is reorganised into a Frame section (body padding, background colour, content body colour) and a Text section (base font size, line spacing), each with a "Reset to default" link. `EmailFramePaddingFields`, `EmailBaseTypographyFields` and `EmailBodyFrame` are exported so a host that supplies its own `render` prop gets the same controls.

  Brings the **email** canvas inset in line with the sent email, now that the author can set it. Three hardcoded insets that stood in for spacing nobody could configure are gone from that canvas:

  - **40px of horizontal padding on every top-level block** (the row's `pl-10` and `.ProseMirror`'s `pr-10`). It reserved inline space for the drag handle and actions panel, which are absolutely positioned outside the content flow, and made the canvas overstate the email's content width by 40px per side.
  - **The matching 40px offset on the drop indicator**, which otherwise sat 40px right of the blocks it belongs between.
  - **The editor's own 40px of vertical padding**, which was _added_ to the Frame value — so a 20px Frame previewed as 60px, and dialling it to 0 previewed more space than 20px did. `EmailBodyFrame` now owns the vertical inset outright.

  All of these are scoped to the email canvas, and the first two to **top-level** blocks within it. Slack, MS Teams, SMS, Push, Inbox, the theme editor and the brand/translation editors keep the padding, the drop-indicator offset and the handle position they already had — as do blocks nested inside email column cells, which have no gutter to move into.

  Top-level list indent drops from 64px to the 40px a mail client gives a bare `<ul>`, which is all the renderer emits. The Frame padding is now the only inset.

  With the padding gone there is no strip inside the block for the handle to sit on, so the email canvas gives it a real 48px gutter to the left of the content column. The gutter has to belong to the block: `draggable` and `dropTargetForElements` are registered on the same element and pragmatic-drag-and-drop resolves drop targets from whatever is under the pointer, so a handle in dead space left the pointer over nothing for the whole drag — first no drop at all, then, once the gutter was made hit-testable by widening the block's layout box, blocks sliding out of their container wherever another rule reset that padding. The hit area is now a `.draggable-item::after` strip, which participates in hit testing but not in layout, so no padding rule can separate it from the handle it serves.

  The handle is also now `z-30`: a selected block's `.node-element` is raised to `z-20`, which painted over the handle and made it unclickable as soon as the caret was in the block.

  Tooltips open after 100ms instead of 500ms, and the previously invisible font-size icon now renders.

### Patch Changes

- 05ed765: Fix list loop path validation so "path not found" warnings clear when sample data is updated, without requiring the loop path field to be edited again.
- 5057229: Let the email style number fields be emptied while typing. Font size, line spacing (document
  and block level) and frame padding were controlled straight from the stored value, so clearing
  one re-derived the same number and pushed it back into the box — backspacing 13 left a 1 that
  refused to delete, and typing 23 over it was impossible. The new `NumberInput` keeps the typed
  text while the field is focused, commits every keystroke so the canvas still updates live, and
  restores a real value on blur.
- fb614f6: Fix empty/unbound variables serializing to `{{}}` (or `{{undefined}}`), which crashed inbox
  sends. An empty mustache is a Handlebars syntax error — the backend render throws and drops
  the whole message (`UNDELIVERABLE`). Every variable-serialization boundary now drops an
  empty-id variable instead of emitting braces: `convertTiptapToElemental`,
  `convertTiptapToMarkdown`, and both variable node schemas (`renderHTML`/`renderText`).
  Existing templates carrying `{{}}` heal on their next save. The editor's "don't flag an
  empty variable while it's being edited" behavior is unchanged.
- 8d8314c: Drop the `p-1` padding from the image block wrapper in the editor canvas. The 4px inset was
  editor-only — the email renderer emits no such padding — so images rendered indented relative
  to text blocks, which sit flush against the block edge. The wrapper keeps `relative` for the
  upload/loading overlay.
- bc53772: Fix the inbox localization preview rendering a blank body.

  `getOrCreateInboxElement` rebuilt the inbox body from a field whitelist, reading text off `.content` only — so a body whose text was in the rich `elements` form rendered blank. `applyLocaleToContent` produces exactly that form when a locale override supplies `elements`, which is why the blank body showed up under a preview locale and nowhere else. Text is now read through `extractPlainTextFromNode`, which handles both storage forms and was already used by inbox's own save path. The same blind spot on the legacy leading-h2 title path is fixed too.

  This also closes a data-loss path: because the localized body arrived blank, the next save wrote it back as an empty paragraph.

  Behavior note: a body whose text was stored as rich `elements` is now flattened to a plain string. That string re-enters markdown parsing on the way into the editor and the next save persists the parsed result, so `Use *stars* here` is stored as `Use stars here` — permanently, not merely rendered that way. Flattening also drops anything a rich child carried beyond its text: a `link` child keeps its label and loses its `href`, and an `img` child disappears. Inbox action buttons are stored as separate `action` elements and are unaffected. This is pre-existing behavior for bodies already stored as plain `content`; what is new is that rich-`elements` bodies now take the same path. They previously rendered blank and were saved as an empty paragraph, so this remains a clear improvement — but it is lossy, not text-transparent.

  Not addressed here, tracked as follow-ups: inbox saves still drop the body's `locales`, so a title-only edit destroys the body's translations; a template holding both a `meta` title and a leading h2 still mis-slots the heading into the body; and with `locale` set while the editor is editable, the first edit persists the translation as the source body.

- f9b5293: Stop the Inbox editor writing an un-interpolated `raw.title`, which made variables in an inbox message title render as literal `{{data.title}}`.

  `createTitleUpdate` wrote the inbox title to **two** places: the `meta` node and the channel node's `raw.title`. Only the first is interpolated. The backend's `getTitle` checks a channel's `raw` block _before_ recursing into its `elements`, and `raw` is never run through handlebars — `transformElementTree` does not descend into it. So the dead copy shadowed the working one and the raw braces reached the inbox. The message body, which goes through the normal element path, interpolated correctly the whole time — which is why this looked like a rendering bug rather than an authoring one.

  The `raw.title` was deliberate, on the premise that the backend consumed it as a channel override via `slotRenderer("title")`. It does not: `slotRenderer` serves the legacy handlebars slot templates and never sees elemental `raw`. Inbox now writes `meta.title` only, matching what Push already did.

  Templates saved by an affected build carry the stale `raw.title` in their stored content, so fixing the write path alone would not have healed them: `updateElemental` copies every existing channel attribute forward, and there was no way to express "remove this attribute" — the spread always resurrected it. A channel attribute passed as an explicit `undefined` now means _delete_, and the Inbox editor always passes `raw`, so an affected template sheds its `raw.title` on the next edit.

- dd9b4f3: Two link fixes in the email editor.

  The link popover now sits above the text toolbar. Tippy puts its own `z-index: 9999` on the
  bubble menu root, so the popover's `z-50` left it drawn behind the toolbar whenever the two
  overlapped; it now renders at `z-[10000]`.

  Creating a link inside a coloured run no longer inherits that colour. The link range is split
  into its own `textStyle` run with the colour cleared, so the link renders in its default colour
  and picks up the block-level colour rather than the surrounding override. Editing an existing
  link — changing its URL or toggling link tracking — leaves the colour alone, so a colour picked
  from the text toolbar after the link exists still wins.

  Links also no longer render at their own font weight. Any global `a { font-weight: … }` a host
  ships beats plain inheritance on every link, and studio's legacy `ThemeWrapper` ships one at
  `500` — so a link inside an `h1` rendered lighter (500) than the heading around it (600). The
  editor's `a.link` rule now states `font-weight: inherit`, alongside the `color` and
  `text-decoration` it already pinned against that same global.

- 3688ee4: Add `previewPanelEnabled` to `TemplateProvider`, letting a host suppress `PreviewPanel`'s
  "View Preview" / "Exit Preview" button. It defaults to `true`, so nothing changes for existing
  hosts; a `PreviewPanel` rendered outside any provider is unaffected.

  `PreviewPanel` floats a pill over the editing canvas whose only content, before a preview mode
  is picked, is that button. A host that drives preview from its own chrome — a "Preview and test"
  screen, say — was left with redundant overlay it could not turn off, since `hideExitButton` is a
  per-call-site prop on the panel rather than something the host configures once.

  When the flag is `false` the button is dropped but the desktop/mobile toggle still renders
  whenever a `previewMode` is already active, so a preview screen keeps its toggle. The panel also
  returns `null` when neither the button nor the toggle would render, instead of leaving an empty
  pill floating over the canvas — previously reachable through `hideExitButton` with no
  `previewMode` set.

- 9e9b91a: Stop serializing the quote frame fields `border_left_width`, `padding_horizontal` and
  `padding_vertical`. No render path reads them — the email renderer reads `border_size` and
  `padding` — and the designer exposes no control for any of them, so they were written on
  every quote purely from the Blockquote attr defaults. `convertElementalToTiptap` still reads
  them (numbers or strings) so quotes stored before this change keep their frame in the editor,
  and they are dropped on the next save. `elemental.types.ts` / `elemental.schema.ts` keep the
  fields marked deprecated and read-only.
- 807b477: Default link blue moves to `#007AFF` — the `a.link` fallback a host gets when it doesn't set `--brand-link-color`.

  Block-level and selected-text typography no longer render blank when unset. The font-size and line-spacing fields on text, quote and list blocks, the button's label size, and the bubble menu's text size now show the value the block or run **already renders at** — the document base, then the tier preset — and keep tracking the document base as it moves. Nothing is written to the block until the author types a _different_ number, so an untouched block still carries no `font_size` / `line_height` of its own.

  The inherited value is resolved by a new `resolveInheritedTypography()`, which mirrors `getEmailEditorDocumentStyleVars` so a field cannot claim a size the canvas doesn't apply: the base font size reaches the body tiers only, the base line height reaches every tier, and a base font size with no base line height auto-scales the way the renderer does. For a text run the closest ancestor block that sets a size wins, matching the CSS-variable cascade the node views build.

  Two consequences worth knowing: typing the number a field was already showing is treated as "inherit" rather than pinning the block to it, and the bubble menu's size button now always shows a number instead of showing nothing when the run inherits.

  Authored text metrics are also capped — 128px font size, 160px line spacing — in every commit path (document, block and per-run), not just as the inputs' `max`, which a typed or pasted value bypasses. Over-limit values are capped rather than dropped.

## 0.8.0

### Minor Changes

- 91b7618: Add inline text color support to the floating formatting menu with a color picker, and fix Elemental ↔ TipTap color conversion to use the correct `textStyle` mark type
- 680d9c7: Add bidirectional label sync for In-app channel buttons, matching Email channel behavior: editable button labels in both sidebar and editor preview with instant per-keystroke synchronization
- 90fc3f7: Add loop support for List blocks, allowing iteration over data collections with configurable data path and loop-aware variable validation ($.item, $.index)
- 4a2cbcb: Add `readOnly` prop to TemplateEditor that disables editing, hides toolbar/sidebar, blocks drag-and-drop, and suppresses auto-save across all channel editors (Email, SMS, Push, Inbox, Slack, MSTeams)
- d432423: Add Columns layout block with 2–4 column support, per-cell styling (padding, background, borders), drag-resize handles, and full Elemental round-trip conversion
- 14a616c: Add Filled/Outlined button style toggle to the Inbox channel sidebar, including a visible border for the outlined variant and consistent button sizing whether one or two buttons are enabled. Round-trip the visual style through the Elemental `action.style` ("button"/"link") field so the backend renders the chosen variant.
- e45e997: add structured conditionals to multiple elements
- e14fca2: Support `{brand.email.backgroundColor}`, `{brand.email.blocksBackgroundColor}`, and `{brand.email.footerBackgroundColor}` refs in `brandColorMapAtom` / `isBrandColorRef`, sourced from `tenant.brand.settings.email.templateOverride` with sensible defaults. Re-export variable atoms (`availableVariablesAtom`, `variablesEnabledAtom`, `variableValidationAtom`, `sampleDataAtom`) from the TemplateEditor entry, and add preview/readonly ProseMirror padding plus empty-placeholder hiding.
- 7e781c4: Add localization/translation support with new TranslationEditor component, useLocalization hook, and text field extraction utilities. Also adds hidePreviewPanelExitButton prop to TemplateEditor.
- 6d55608: Add brand colors to color picker — derives primary/secondary/tertiary from tenant brand data and displays them as quick-pick swatches above preset colors. Also exports `DEFAULT_PRESET_COLORS` for external consumers and fixes the transparent swatch rendering.

### Patch Changes

- 3c070a1: Fix column-layout drag-and-drop edge behavior so top/bottom drop indicators stay stable and drops route to the parent column edge when a nested column cell is foremost. Add regression test coverage for the column-cell-to-parent-edge rerouting path.
- 6ac0f73: Rename "Custom Code" block to "HTML" across all UI labels, file names, exports, and documentation
- 79ad545: Fix BrandFooter placeholder for empty content and fix flaky/broken e2e tests (alignment helper, read-only editor selector, variable chip timing)

## 0.7.0

### Minor Changes

- 2712a2d: Disable all variable functionality when `variables` prop is not provided to `TemplateEditor` — the variable toolbar button is hidden and typing `{{` no longer creates variable chips. Pass `variables={{}}` to enable variables without autocomplete suggestions.

### Patch Changes

- 6356be5: Hide bold button in TextMenu when cursor is inside a heading (h1/h2/h3), since the email renderer applies font-weight to the entire heading container making inline bold indistinguishable
- 666b0fb: Fix locale preservation across converters and channel cleaning: support structured `elements` format in text node locales, add missing `locales` to ActionNode/QuoteNode schemas, preserve locales through ButtonRow round-trips, and prevent locale data loss in Inbox/Push/SMS channel cleaning functions
- ffd60b5: Fix variable chip formatting: preserve bold/italic/underline/strikethrough marks through TipTap↔Elemental conversion, display formatting visually on chips, and show selection highlight when variables are part of a text selection
- fb45131: Fix caret placement in subject VariableInput when clicking empty space past content or after trailing variable chips
- 0548769: Fix email editor font styles to match backend MJML rendering

  - Set email editor font-family to `Helvetica, Arial, sans-serif` (matching backend `<mj-all>`)
  - Align font-size, color, and line-height for all text styles (text, h1, h2, subtext, quote) with backend values
  - Fix heading 3 (subtext) round-trip: saving no longer silently converts h3 to h2, and loading correctly restores subtext as h3

- 5fc5b5d: Fix list items with links and variables breaking into multiple lines after reload by grouping inline elements into a single paragraph during Elemental-to-TipTap conversion
- 7aa77bc: Fix variable chip caret alignment in subject line input by switching from flex to inline flow layout
- e2c7a04: support variableViewMode in BrandFooter for Show Variables toogle
- 0697b99: Fix sidebar selection focus loss on Slack, MSTeams, SMS, Inbox, and Push channels by adding formUpdating and sidebar-form guards to the setContent restoration effect
- 906ebd0: Fix pasting a quote block inside another quote block creating nested blockquotes — now only the text content is pasted, preserving the target block's configuration
- 6428518: Fix text variables not converting to variable chips on paste when {{variable}} patterns are split across multiple HTML span elements by the browser clipboard
- 9613b29: Fix copying multiple blocks stripping out variables when pasting into fixed channels (SMS, Push, Inbox) — formatting is correctly removed but variable nodes are now preserved
- 40617d1: Fix Button element padding regression: restore separate horizontal/vertical padding controls with icons, remove hidden +2/+10 offsets so sidebar values match rendered output, and add backward compatibility for the old single-value format
- 888404a: Fix variable chip overflow in SMS and Push editors by reducing max display width from 24ch to 14ch via CSS custom property
- 1016a0f: Fix Tab/Shift+Tab navigation to place the text caret at the end of text blocks (paragraph, heading) instead of blurring the editor
- 23c25da: Fix Escape key not deselecting elements in Slack and MSTeams channels by adding keyboard shortcut handler and document keydown listener matching Email channel behavior
- e0e97c6: Fix Inbox channel sidebar buttons: Switch toggles now correctly trigger editor updates, and changing Action URL no longer resets the secondary button toggle state
- 7b7ee0d: Fix inbox and push channel header/title not rendering in sent messages by syncing meta.title to raw channel override for inbox and to channels.push.title for push notifications

## 0.6.0

### Minor Changes

- 38c7b26: Add Shadow DOM compatibility for drag-and-drop with `applyShadowDomDndFix` utility. Fixes the known incompatibility between pragmatic-drag-and-drop and Shadow DOM where event re-targeting breaks element detection.
- f9b69ba: add ability for cds integrations to provide autocomplete lists
- 63ab844: list should be a separate block instead of a component of text menu
- c8e2b15: Auto-select elements after drag and drop from Blocks library: newly added blocks are now automatically selected, showing the blue selection border and opening their properties panel in the sidebar

### Patch Changes

- dca4c9a: Rewrite Elemental conversion utilities to use structured elements format: convertTiptapToElemental now outputs an `elements` array with typed sub-elements (type: "string" | "link") and boolean formatting flags (bold, italic, etc.) instead of markdown content strings; convertElementalToTiptap now supports the `elements` array input format with variable and formatting-flag handling; includes alignment mapping between Elemental "full" and TipTap "justify", button padding calculation fixes, and removal of border_color/border_size from list conversion output
- 7b5b7e3: add open link and save buttons to hyperlink editor
- dca4c9a: Disable rich text formatting keyboard shortcuts (bold, italic, underline, strikethrough) for channels that don't support them (SMS, Push, In-app), preventing formatting from being applied to plain-text content
- b07b70e: include variable view mode prop
- 0883072: change default label of button to "Enter text"
- 15cd6f1: Fix undo requiring two Ctrl+Z presses and improve undo granularity

  - Exclude visual-only selection state (isSelected attribute) updates from undo history by setting addToHistory: false on the updateSelectionState transaction
  - Reduce history newGroupDelay from 500ms to 100ms for more granular undo steps, matching the behavior of standard text editors

- 3f300b2: Fix Tab key navigation to allow normal form field navigation when focus is in sidebar form inputs instead of triggering editor block navigation
- 41280ee: Fix In-app channel: clicking Header no longer places caret in Button, and typing in Header/Body now correctly triggers auto-save
- 4328ed9: Fix sidebar form focus being lost when typing by preventing content restoration during active form edits
- 897b1b0: export flush for auto save
- a641ed2: Fix cursor navigation around Variable nodes after hard breaks with custom ProseMirror plugins and visual cursor indicator
- 0883072: add label editing input for button
- 0328fc3: Fix Custom Code element appearing in front of expanded editor overlay by increasing z-index values for backdrop and expanded sidebar
- c8e2b15: Fix email subject locales not preserved when loading templates: preserve locales property from meta elements during template save for email, push, and inbox channels
- dca4c9a: Improve Blockquote visual consistency: reduce border-left width from 4px to 2px, set default vertical padding to 0, add italic styling to match email rendering of <blockquote>, and hide the italic toggle from the toolbar when editing blockquotes
- dca4c9a: Fix List component: remove unsupported borderColor/borderWidth attributes that were not part of the Elemental spec, force nested lists to always render as unordered (only top-level list type is user-configurable), and fix grey hover border appearing in preview/readonly mode
- 1855699: add anchor tag to button and hyperlink on preview mode
- dca4c9a: Remove rich text formatting (bold, italic, underline, strikethrough) from button labels: the ProseMirror schema now uses `content: "text*"` with `marks: ""` to disallow marks, formatting keyboard shortcuts are blocked inside button nodes, and legacy formatting attributes/toolbar commands have been removed
- c8e2b15: Fix email subject input to behave as single-line text field: prevent multi-line wrapping, horizontal overflow expansion, and improve cursor positioning after variable chips

## 0.5.1

### Patch Changes

- 7205adb: fix: prevent template content from reverting after programmatic updates

  fix: stabilize EditorProvider in SMS/Push/Inbox to prevent content loss

## 0.5.0

### Minor Changes

- 4120f75: Add List extension with support for ordered and bullet lists, enhance blockquote to support nested lists, add read-only mode support to Variable components, and export new utility functions and social media icons
- 44a2615: Add comprehensive List extension with ordered and unordered lists, ListForm for styling customization, improved list toggle functionality and nested list handling, and refactored ImageBlock width handling for consistency

### Patch Changes

- 44a2615: Refactor ImageBlock width handling for improved consistency, enhance list toggle functionality with better selection handling, and add ListForm component for list styling customization
- 4120f75: Export `convertTiptapToMarkdown` utility function for converting Tiptap editor content to Markdown format
- b75e1bc: add hideCloseButton option to item sidebar

## 0.4.0

### Minor Changes

- 9eae169: Add custom variable validation with configurable behavior. New `variableValidation` prop on TemplateEditor and BrandEditor allows restricting which variable names are allowed, with options for invalid behavior (`mark` or `remove`) and toast notifications via `invalidMessage`.
- 006632c: Restore variable autocomplete functionality.

  **Changes:**

  - The `variables` prop is now active again - when provided, typing `{{` shows an autocomplete dropdown with matching variables
  - Added `disableVariablesAutocomplete` prop (default: `false`) - when `true`, disables autocomplete and allows users to type any variable name freely
  - When autocomplete is enabled with `variables` provided, users can filter and select from the available variables list

  **Usage with autocomplete (restrictive - for Courier Create):**

  ```tsx
  <TemplateEditor variables={{ user: { name: "", email: "" }, order: { id: "" } }} />
  ```

  **Usage without autocomplete (permissive - for Courier's product):**

  ```tsx
  <TemplateEditor disableVariablesAutocomplete />
  ```

  The `variables` and `disableVariablesAutocomplete` props can be combined with the new `variableValidation` prop for stricter enforcement of allowed variable names.

### Patch Changes

- c2b9221: export provider defaults

## 0.3.0

### Minor Changes

- fb7b353: Add automatic routing sync to saveTemplate - routing prop from TemplateEditor is now synced to state and used by default when calling saveTemplate(), eliminating the need to pass routing explicitly
- f7cde45: Add `useBlockConfig` hook for customizing the block library. Supports configuring visible blocks, setting default attributes for block types, registering presets (pre-configured block variants with custom icons), and programmatically inserting blocks.
- d7a2df8: Add VariableInput component to display variable chips in email subject field
- 639cf2b: include useVariables hook
- f896618: Add multi-column layout support with drag-and-drop functionality and email compatibility
- 204e864: Add dark mode support with colorScheme prop for TemplateEditor, BrandEditor, and all channel components. Enhanced dark theme with comprehensive color definitions for proper UI contrast.
- bf7c6b7: Redesign variable insertion flow: typing `{{` or clicking the variable button now inserts an editable variable chip with inline editing, on-blur validation with red styling for invalid names, and display truncation for long variable names
- 32e6aed: Add variable name validation following JSON property name rules, introduce disableSuggestions option for Variable extension to disable autocomplete dropdown, and enhance selection styling for Blockquote and ButtonRow components
- c516b5b: Add VariableTextarea component that renders {{variable}} patterns as styled chips, and integrate it into Button and ImageBlock forms for link and alt text fields
- 68a06e6: Add `duplicateTemplate` function to `useTemplateActions` hook for creating copies of templates. Supports both quick duplication (auto-generates `{templateId}-copy` name) and custom template IDs.
- 8f48e5f: remove unsupported properties from blockquote element

### Patch Changes

- c92a871: Fix "Maximum update depth exceeded" error in TemplateEditor by implementing debounced image validation, improving variable deletion handling, and adding custom code styling for empty nodes to prevent infinite update loops.
- 00845ba: Fix race condition bug causing data loss during auto-save when typing with short pauses in Email Subject field. Implemented flush mechanism to ensure all pending debounced updates complete before auto-save executes.
- 50fb49f: remove unsupported options from ms teams editor
- fe08677: fix race condition on useChannels
- 63bc51d: Remove non-functional size and borderWidth properties from Button component for improved email client compatibility
- 7f90c4b: Fix In-app channel button editing issues: resolved Action URL value inheritance when switching channels, fixed two-button mode glitches (uneditable second button, content replacement), and enabled editing of button text containing variables
- 639cf2b: improve variable extraction rules
- 63bc51d: Fix email text and header properties not being preserved: remove unsupported borderRadius and textColor properties from text/heading/image blocks, migrate border format from nested object to flat properties (border_color, border_size, border_width) with backward compatibility for legacy templates, add blank image placeholder detection utility, and fix auto-save triggering after drag-and-drop operations
- 6fb86be: remove style properties from button
- 803a8d7: break long links into multiple lines on sms
- 1d45253: Fix text menu visibility logic for blockquote elements to only show on actual text selection, disable unsupported inline code formatting, and improve markdown processing for consecutive asterisks
- 28c361d: for quote blocks, bold OR italic on ms teams / slack

## 0.2.0

### Minor Changes

- d1a97de: Add `contentTransformer` API to `useTemplateActions` for programmatic content enrichment (e.g., adding locales)

### Patch Changes

- e83a947: update variables design

### Deprecations

- `VariableTypeHandler` export is deprecated. Use `VariableInputRule` instead. The old export is now an alias provided for backwards compatibility and will be removed in a future major version.
- ddd4530: fix email channel being recreated unexpectedly
- 1fd5a83: include prop to hide email preview panel toggle button
- 2ee1b7b: Add read-only mode support to all channel editors
- 73b6926: Fix auto-save race condition where pending changes were dropped during rapid typing. Added debouncing for subject field updates and content deduplication to prevent unnecessary saves. Includes comprehensive test coverage for race condition handling.

## 0.1.0

### Minor Changes

- a6b3ca0: Migrate SMS and Push channels from raw to elements structure for consistency with other channels

### Patch Changes

- ce48c5e: update spacer default size from 6 to 24
- 13fa0d2: update custom html code block placeholder message for clarity

## 0.0.10

### Patch Changes

- 2c6dae5: add html div props to slack and teams designers
- 68e1ca8: add slack and ms teams channels
- 5e0e386: Adds Elemental locales support

## 0.0.9

### Patch Changes

- f78b0c1: Simplifies TemplateProvider and related components by removing unused override functions and enhancing image upload handling

## 0.0.8

### Patch Changes

- 4cb3ce8: Fixes bugs related to routing prop
- 7b1c563: Add Custom HTML block support

## 0.0.7

### Patch Changes

- 0f37e50: Fix broken onChange handler

## 0.0.6

### Patch Changes

- e8ac93c: Add customizable image upload functionality
- 73b3841: Deprecate channels prop of TemplateEditor in favor of routing["channels"]
- 8ae1086: Fixes updating BrandFooter value

## 0.0.5

### Patch Changes

- c7381b6: Fixes code examples in README

## 0.0.4

### Patch Changes

- 8a7c002: Fix channels data structure
- eb5a589: Enhance error handling
- 390691e: Introduce additional APIs

## 0.0.3

### Patch Changes

- 742b8bb: [TemplateEditor]: add SMS, Push, In-app notification channels

## 0.0.2

### Patch Changes

- daac6d5: Re-publish ver 0.0.1 as 0.0.2 to npm

## 0.0.1

### Patch Changes

- 3f3ed7f: Initial release of the React Designer component with rich text editing, formatting options, drag-and-drop functionality, and responsive design for email template creation.
