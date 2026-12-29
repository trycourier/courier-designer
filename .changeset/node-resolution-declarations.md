---
"@trycourier/react-designer": patch
---

Type declarations now also resolve under `moduleResolution: "node"`, which ignores package `exports` maps. The variant types of `Button`, `Toggle`, `ToggleGroup` and `Label` were inferred from `class-variance-authority` and pointed at its `types` subpath, and `MonacoCodeEditor` imported `monaco-editor`'s types directly, which newer monaco versions expose only through `exports`. With `skipLibCheck: false` both were TS2307/TS7016 errors in our declarations. The variant options are now spelled out (`ButtonVariantOptions`, `ToggleVariantProps`) and the Monaco editor type comes from `@monaco-editor/react`. No runtime change.
