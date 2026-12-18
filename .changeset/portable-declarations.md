---
"@trycourier/react-designer": patch
---

Ship type declarations that resolve outside this repo. The published `.d.ts` files imported 177 paths through the internal `@/` alias, which consumers don't have: with `skipLibCheck: false` that was 127 TS2307 errors, and with `skipLibCheck: true` (the default in most apps) `ElementalContent`, `CHANNELS`, the providers and around twenty other exports silently became `any`. Declarations now use relative imports with explicit `.js` extensions, so they also resolve under `moduleResolution: "node16"`/`"nodenext"`. `useTemplateStore` no longer leaks jotai's `INTERNAL_DevStoreRev4` (missing from current jotai).
