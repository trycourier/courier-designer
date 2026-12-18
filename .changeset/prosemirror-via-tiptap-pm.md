---
"@trycourier/react-designer": patch
---

Resolve ProseMirror through the declared `@tiptap/pm` dependency. The published bundle imported `prosemirror-model`, `prosemirror-state`, `prosemirror-transform` and `prosemirror-view` directly, but none of them is a dependency of the package, so it only loaded when a package manager happened to hoist them. Under pnpm without hoisting (or Yarn PnP) importing the designer failed with `Cannot find package 'prosemirror-state'`. The source now imports `@tiptap/pm/*`, which also stops bundling a private copy of `prosemirror-keymap` and `prosemirror-schema-list`, and the build fails if the bundle ever imports a package that is not declared.
