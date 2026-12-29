# Courier Editor Monorepo

This monorepo contains the Courier Editor implementation and its ecosystem packages.

## Getting Started

1. Run `pnpm install` to install the dependencies.
2. Run `pnpm build` to build workspace packages (required so apps can resolve `@trycourier/react-designer`). The designer's default API URL (`https://api.courier.com/client/q`) is baked in at build time; to build against another endpoint, set `API_URL` in the environment or in `packages/react-designer/.env` (see `packages/react-designer/.env.example`).
3. Give the demo apps credentials: copy `apps/editor-dev/.env.example` to `apps/editor-dev/.env` and `apps/nextjs-demo/.env.example` to `apps/nextjs-demo/.env.local`, then fill in a designer JWT, tenant ID and template ID. See "Authentication" in [`packages/react-designer/README.md`](packages/react-designer/README.md) for how to issue the JWT.
4. Run `pnpm dev` to start the development environment.

### Workspace Scripts

- `pnpm dev` - Starts the development environment
- `pnpm build` - Builds all packages
- `pnpm test` - Runs tests across all packages
- `pnpm lint` - Runs linting across all packages

## Architecture

This monorepo uses a layered architecture:

1. **Core Layer** (`react-designer`)

   - Contains the core editor implementation
   - Implements all core editing functionality
   - Exports React components, types, and hooks

2. **Framework Adapters** (`vue-designer`)

   - **Not maintained and not published.** `@trycourier/vue-designer` is a private workspace package kept for reference only.
   - It wraps an `Editor` export that `@trycourier/react-designer` no longer has (the designer is now `TemplateEditor` inside a `TemplateProvider`), so it builds but fails as soon as it renders (`Editor` is `undefined`).
   - To use the designer from Vue, mount `TemplateProvider` and `TemplateEditor` from `@trycourier/react-designer` with React yourself.

3. **Development Tools** (`editor-dev`)
   - Provides development environment
   - Used for development, testing and demonstration

## Package Management

This monorepo uses `pnpm` workspaces for package management. The workspace configuration can be found in `pnpm-workspace.yaml`.

## Support

For support, please open an issue in the repository or contact the maintainers.
