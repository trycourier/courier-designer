# External-consumer harness

Checks that `@trycourier/react-designer` still installs and works as a plain npm
dependency, the way customers use it: built, `pnpm pack`ed, and installed from the
tarball into two fresh apps outside the workspace (no `workspace:` links).

```bash
pnpm consumer:test                      # build, pack, check both hosts
pnpm consumer:test --skip-build         # reuse packages/react-designer/dist
pnpm consumer:test --host vite-react18  # one host only
pnpm consumer:test --update-baseline    # rewrite bundle-size.baseline.json
```

Needs the Node version in `.nvmrc`, `pnpm` and network access to npm. Work happens in
`$CONSUMER_TEST_DIR` (default `$TMPDIR/courier-designer-consumer`), outside the repo so
neither installer sees the workspace; logs, Playwright traces and
`bundle-size.json` land in its `results/`. One Chromium, one worker. About 2–3 minutes.

## Hosts

| Host | Stack | Installer |
| --- | --- | --- |
| `hosts/vite-react18` | Vite 5, React 18, TypeScript, Tailwind 3 preflight | npm (hoisted) |
| `hosts/next-react19` | Next 15 App Router, React 19, TypeScript, Tailwind 4 preflight | pnpm (strict) |

Both render `shared/DesignerHarness.tsx` (copied in at run time): `TemplateEditor` in a
`TemplateProvider` and `BrandEditor` in a `BrandProvider`, with the designer CSS imported
as the README says, followed by the host's Tailwind stylesheet. Host dependencies are
pinned and there is no lockfile, so the designer's own dependency ranges resolve fresh,
as they would for a new customer. `apiUrl` points at `/mock-courier/...`, which the
Playwright spec answers; nothing calls Courier.

## Checks

1. Package build (`pnpm --dir packages/react-designer build`).
2. `check-dist-imports.mjs`: every bare import left in `dist/{esm,cjs}/index.js` is a
   declared dependency or peer. Hosts often still work through hoisting or npm/pnpm
   auto-installed peers, so this is the only check that catches it.
3. Per host: install; no peer-dependency warnings in the install log;
   `tsc --noEmit` (with `skipLibCheck`, the scaffold default); the same with
   `--skipLibCheck false`, failing on any `.d.ts` error not listed in `known-issues.json`
   (`check-lib-types.mjs`); production build; bundle size.
4. Playwright smoke (`runner/smoke.spec.ts`) against the production server: editor
   renders, typed text reaches `onChange` as Elemental, drag a block from the sidebar,
   add and edit the SMS channel, dark theme via the `theme` prop, host styles survive the
   designer CSS, BrandEditor renders and an edit triggers a save. Every test fails on a
   console error or uncaught exception.

## Known issues

Pre-existing problems are recorded so the harness is green on `main` but goes red on
anything new — and when a known issue is fixed:

- `known-issues.json`: undeclared bundle imports and shipped `.d.ts` error classes.
- `test.fail(...)` in `smoke.spec.ts`: a fixed issue turns into an unexpected pass, which
  fails the run; delete the `test.fail` line then.

## Bundle size

`measure-bundle.mjs` sums raw and gzip bytes of each host's client JS/CSS, plus the
designer's share: the `courier-designer` manual chunk in Vite (designer plus the
dependencies only it uses), and in Next the chunks containing designer-only markers.
The two hosts measure differently, so compare each host to its own baseline. Runs print
the delta against `bundle-size.baseline.json`; they do not fail on size.
