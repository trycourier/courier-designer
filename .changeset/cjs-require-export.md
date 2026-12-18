---
"@trycourier/react-designer": patch
---

Make `require("@trycourier/react-designer")` work. The package is `"type": "module"`, so Node loaded the CommonJS build in `dist/cjs/index.js` as an ES module and threw `module is not defined in ES module scope`. `dist/cjs` now has its own `package.json` marking it CommonJS, and ships a copy of the type declarations so the `require` condition resolves to CommonJS types instead of ESM ones (TypeScript TS1479 under `moduleResolution: "node16"`). `lucide-react` moves from 0.473 to 0.476: 0.473 has the same CommonJS packaging bug, so `require()` still failed inside it. The `./next` subpath export now lists `types` per condition, so TypeScript finds its declarations.

Both bundles now import handlebars' prebuilt `dist/cjs/handlebars.js` (the build browsers already get) instead of its Node entry, so webpack no longer warns `require.extensions is not supported by webpack` when a Next.js server build bundles the CommonJS output.
