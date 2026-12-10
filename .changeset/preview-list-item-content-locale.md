---
"@trycourier/react-designer": patch
---

Show list-item translations in the localized preview. Studio saves an unformatted list-item translation as `content` on the locale, and the preview kept the item's English `elements`, so a French preview showed English bullets while the send was correct. The preview now swaps the translation into the item's text the same way the send does, keeping nested sub-lists, and a locale with `elements` still takes precedence.
