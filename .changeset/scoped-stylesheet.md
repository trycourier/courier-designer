---
"@trycourier/react-designer": minor
---

New opt-in stylesheet, `@trycourier/react-designer/styles.scoped.css`, for hosts that embed the designer beside their own UI. It has the same rules as `styles.css`, but each one applies only inside the designer's root element and the tooltips, popovers and menus it opens, which now carry a `data-courier-portal` attribute. The reset, the `--tw-*` defaults and the editor's element rules no longer restyle the host's headings, buttons, form fields, other Tiptap editors, or its own tooltips and popovers. The scope is added with `:where()`, so the host's own rules still win. With it, the designer uses its own font rather than inheriting the page's, and a standalone `VariableInput`, `VariableTextarea` or `TranslationEditor` needs a `theme-container` ancestor. `styles.css` is unchanged, so existing integrations see no difference.
