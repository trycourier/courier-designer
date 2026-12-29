# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Repository Overview

This is a monorepo for the Courier Editor - a rich text editor library built with React and TipTap, designed for creating multi-channel message templates (email, SMS, push, inbox). The editor uses a custom "Elemental" content format and supports email compatibility across major email clients.

## Package Management & Development Commands

This project uses `pnpm` workspaces with Turborepo for build orchestration.

### Essential Commands

```bash
pnpm install              # Install dependencies
pnpm dev                  # Start development environment
pnpm build                # Build all packages
pnpm lint                 # Lint all packages
pnpm test                 # Run tests across all packages
```

### Package-Specific Commands

For `packages/react-designer` (the core library):
```bash
pnpm --filter @trycourier/react-designer build    # Build the core package
pnpm --filter @trycourier/react-designer test     # Run vitest tests
pnpm --filter @trycourier/react-designer typecheck # Typecheck source and tests (CI runs this)
pnpm --filter @trycourier/react-designer test:watch    # Watch mode for tests
pnpm --filter @trycourier/react-designer test:e2e # Run Playwright e2e tests
pnpm --filter @trycourier/react-designer dev      # Watch mode build
```

For `apps/editor-dev` (development environment):
```bash
pnpm --filter editor-dev dev    # Start Vite dev server
```

### Release Management

This project uses Changesets for version management:
```bash
pnpm changeset                  # Create a new changeset
pnpm version-packages           # Bump versions based on changesets
pnpm release                    # Build and publish packages
pnpm release:canary             # Publish canary version
```

**Every PR that changes `packages/*` must include a changeset** — a file under
`.changeset/` naming the package and the bump (`patch` / `minor` / `major`) and
describing the change in prose. Without one the release workflow ships nothing:
the package version never moves, so the fix never reaches npm and never reaches
the hosts that vendor a built `dist` (frontend/studio keys its caches on that
version string). Add it in the same commit as the change, not as a follow-up.
Docs-, CI- and test-only PRs are the only ones that legitimately skip it.

## Architecture

### Layered Structure

1. **Core Library** (`packages/react-designer`)
   - Embeddable React editor component
   - Exports `TemplateEditor`, `BrandEditor`, providers, and utilities
   - Main entry point: `packages/react-designer/src/index.ts`
   - All new features should be developed here first

2. **Framework Adapters** (`packages/vue-designer`)
   - Vue wrapper (not actively maintained - ignore for now)

3. **Development Apps**
   - `apps/editor-dev` - Vite-based dev environment for testing the editor
   - `apps/nextjs-demo` - Next.js integration example

### Key Concepts

**Elemental Content Format**: Custom JSON structure for representing rich content across channels. The core type is `ElementalContent` with a version field and elements array containing nodes like `text`, `action`, `image`, `divider`, `quote`, `html`, `list`, etc.

**Multi-Channel Support**: Templates can contain channel-specific content (email, SMS, push, inbox). Each channel has its own editor layout and rendering requirements.

**Conversion Flow**: Content flows through transformations:
- External API: Elemental JSON format
- Internal editor: TipTap/ProseMirror document
- Utilities in `lib/utils/` handle conversions (`convertElementalToTiptap`, `convertTiptapToElemental`)

**State Management**: Uses Jotai for global state
- Template state in `components/Providers/store.ts`
- Channel/editor state in `components/TemplateEditor/store.ts`
- Brand editor state in `components/BrandEditor/store.ts`

### Directory Structure

```
packages/react-designer/src/
├── components/
│   ├── TemplateEditor/        # Main editor component
│   │   ├── Channels/          # Email, SMS, Push, Inbox layouts
│   │   ├── Layout/            # Editor layout components
│   │   └── TemplateEditor.tsx # Main entry component
│   ├── BrandEditor/           # Brand/theme configuration
│   ├── Providers/             # Context providers for template actions
│   ├── extensions/            # TipTap extensions (custom nodes/marks)
│   ├── ui-kit/                # Reusable UI components (Radix-based)
│   └── ui/                    # Additional UI components
├── lib/
│   └── utils/                 # Conversion utilities, helpers
├── types/                     # TypeScript definitions
│   ├── elemental.types.ts     # Elemental format types
│   └── tiptap.types.ts        # TipTap-specific types
├── hooks/                     # React hooks
└── store.ts                   # Global atoms
```

## Technology Stack

- **React 18** - UI framework (peer dependency)
- **TipTap** - Rich text editing framework built on ProseMirror
- **Jotai** - Atomic state management
- **Tailwind CSS** - Styling with `courier-` prefix to avoid conflicts
- **DnD Kit** - Drag and drop functionality
- **Radix UI** - Accessible UI primitives
- **TypeScript** - Type safety
- **Vitest** - Unit testing
- **Playwright** - E2E testing
- **esbuild** - Build tool (ESM + CJS outputs)

## Component Development Guidelines

### Styling Requirements

- **CRITICAL**: All Tailwind classes must use `courier-` prefix (e.g., `courier-bg-blue-500`)
- This prevents style conflicts when the editor is embedded in other applications
- Use CSS variables for theming when possible
- Avoid inline styles except for dynamic values

### Component Standards

- Use functional components with TypeScript
- Props interfaces should be suffixed with `Props`
- Use React.forwardRef when components need to expose DOM refs
- Keep components focused on single responsibility
- Extract complex logic into custom hooks

### TipTap Extension Development

Extensions are in `components/extensions/`. Each extension typically has:
- `ExtensionName.ts` - The TipTap extension definition
- `ExtensionNameView.tsx` - React component for node rendering
- `ExtensionName.test.tsx` - Tests

When creating custom nodes:
- Define clear schemas for parsing/serialization
- Implement conversion to/from Elemental format in utils
- Support keyboard navigation and accessibility
- Ensure email compatibility if the node appears in email templates

### Email Compatibility

For components that render in email:
- Use table-based layouts (no flexbox/grid)
- Inline all CSS at export time
- Avoid unsupported CSS properties (positioning, transforms, etc.)
- Test with major email clients (Gmail, Outlook, Apple Mail)
- Provide fallbacks for unsupported features
- Keep nested tables ≤ 4 levels deep
- Always include alt text for images
- Use web-safe fonts or provide fallbacks

### State Management

- Use Jotai atoms for shared state
- Keep state as local as possible (prefer useState before global atoms)
- Document the purpose and usage of each atom
- Avoid prop drilling - use atoms or context for deeply nested state

## Testing

- Unit tests: Vitest (run with `pnpm test` or `pnpm test:watch`)
- E2E tests: Playwright (run with `pnpm test:e2e`) — **local only**. The
  `e2e-test` job in `.github/workflows/check-pull-request.yml` is gated behind
  `if: false` (C-20083): ~20 min per PR and flaky, so it blocked merges without
  catching real regressions. To re-enable, remove the `if: false`.
- Test files colocated with source files (e.g., `Component.test.tsx`), except
  where a directory has enough of them to drown its source: `lib/utils/handlebars`
  keeps its tests and fixtures under `__tests__/`, which `tsconfig.build.json`
  excludes from the published `dist`
- Write tests for utility functions and component behavior
- Test email rendering compatibility for email-specific features

### Full-Cycle E2E Tests

Full-cycle tests verify the complete pipeline: Designer → Elemental → Courier API → Rendered Email. They run against the **real Courier production API**.

```bash
pnpm --filter @trycourier/react-designer test:e2e:fullcycle
```

**Setup:**
1. Copy `packages/react-designer/.env.fullcycle.example` to `.env.fullcycle`
2. Fill in `COURIER_AUTH_TOKEN` (workspace API key) and `VITE_JWT_TOKEN` (Designer JWT)
3. Set `VITE_TENANT_ID` and `VITE_TEMPLATE_ID` for your workspace

**Test files** are in `packages/react-designer/e2e/full-cycle/`:
- `full-cycle-utils.ts` — shared helpers (editor loading, API calls, polling)
- `full-cycle.spec.ts` — bold formatting round-trip
- `button-padding.spec.ts` — padding consistency between Designer and email
- `visual-snapshot.spec.ts` — pixel-level visual comparison per element

**CI:** Disabled. The `full-cycle-e2e-test` job in `.github/workflows/check-pull-request.yml` is gated behind `if: false` because it hits the real Courier production API (slow + flaky on PRs). Run these tests locally instead. To re-enable, remove the `if: false` — credentials are already stored as GitHub repository secrets (`COURIER_AUTH_TOKEN`, `VITE_JWT_TOKEN`, `VITE_API_URL`, `VITE_TENANT_ID`, `VITE_TEMPLATE_ID`).

## Build System

The build uses a custom esbuild setup (`build.js`):
1. Generates theme CSS from design tokens
2. Processes CSS with PostCSS (Tailwind, autoprefixer)
3. Builds ESM and CJS outputs
4. Generates TypeScript declarations

Watch mode: `pnpm dev` (in react-designer)
Production build: `pnpm build`

## Important Notes

- **Always develop in `packages/react-designer` first** - this is the core embeddable library
- `apps/editor-dev` is for testing/development only
- Vue package is not actively maintained
- Brand editor allows configuring colors, fonts, and theme for templates
- The editor supports custom variables that can be injected into content
- Auto-save functionality is built-in (controlled via props)
- The editor exports both controlled and uncontrolled usage patterns

## Common Patterns

### Adding a New Block Type

1. Create extension in `components/extensions/NewBlock/`
2. Define TipTap node schema
3. Create React component for rendering
4. Add conversion logic in `lib/utils/convertElementalToTiptap.ts` and `convertTiptapToElemental.ts`
5. Update `ElementalNode` type in `types/elemental.types.ts`
6. Add to extension kit in `components/extensions/extension-kit.ts`
7. Test with email rendering if applicable

### Accessing Editor State

```typescript
import { useAtomValue } from 'jotai';
import { templateDataAtom } from '@/components/Providers/store';

const MyComponent = () => {
  const templateData = useAtomValue(templateDataAtom);
  // Use templateData...
};
```

### Using Template Actions

```typescript
import { useTemplateActions } from '@trycourier/react-designer';

const MyComponent = () => {
  const { saveTemplate, publishTemplate, getTemplate } = useTemplateActions();
  // Use actions...
};
```
