# A Vue Wrapper for the Courier React Editor

A Vue wrapper for the Courier React Editor.

> **Not maintained and not published.** This private package still imports `Editor` from `@trycourier/react-designer`, an export the designer no longer has (it is now `TemplateEditor` inside a `TemplateProvider`). It builds, but the wrapped component is `undefined` at runtime. To use the designer from Vue, mount `TemplateProvider` and `TemplateEditor` with React yourself.

### Scripts

- `pnpm dev` - Starts the development environment
- `pnpm build` - Builds the package
- `pnpm test` - Runs tests
- `pnpm lint` - Runs linting
