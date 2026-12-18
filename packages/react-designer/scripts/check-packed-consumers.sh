#!/usr/bin/env bash
# Run after building react-designer. Installs the packed tarball the way a
# consumer would and checks that it loads and type-checks from both module
# systems:
#   - CommonJS: require() resolves dist/cjs and loads it as CommonJS
#   - ESM: import works from a pnpm install with hoisting off, so only
#     declared dependencies are visible
#   - Types: a strict app with skipLibCheck: false reports no errors in
#     react-designer's own declarations, and exported types are not `any`,
#     under each module resolution a consumer may use: bundler, node16 and
#     node (node10). The last one ignores `exports` maps, so it catches
#     declarations that reach a dependency's types only through one.
set -euo pipefail

package_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
scratch="$(mktemp -d)"
trap 'rm -rf "$scratch"' EXIT

# Pass a tarball to check an already-packed build instead of packing this one.
if [ $# -gt 0 ]; then
  tarball="$(cd "$(dirname "$1")" && pwd)/$(basename "$1")"
else
  cd "$scratch"
  tarball="$scratch/$(npm pack "$package_dir" --ignore-scripts --pack-destination "$scratch" --quiet)"
fi

echo "Checking require() from a CommonJS app"
mkdir "$scratch/cjs" && cd "$scratch/cjs"
printf '{"private":true,"type":"commonjs"}\n' > package.json
npm install --ignore-scripts --no-audit --no-fund --loglevel=error "$tarball" react@18 react-dom@18
node -e '
  const assert = require("node:assert/strict");
  const designer = require("@trycourier/react-designer");
  assert.ok(designer.TemplateEditor);
  assert.match(require.resolve("@trycourier/react-designer"), /dist[\\/]cjs[\\/]index\.js$/);
  console.log("PASS: require() loaded the CommonJS build");
'

echo "Checking import from a non-hoisted pnpm app"
mkdir "$scratch/strict" && cd "$scratch/strict"
printf '{"private":true,"type":"module"}\n' > package.json
printf 'hoist=false\n' > .npmrc
npx --yes pnpm@10 add --ignore-scripts --silent "$tarball" react@18 react-dom@18
node --input-type=module -e '
  import { TemplateEditor } from "@trycourier/react-designer";
  if (!TemplateEditor) throw new Error("TemplateEditor missing");
  console.log("PASS: import resolved with only declared dependencies");
'

echo "Checking declarations with skipLibCheck: false"
mkdir "$scratch/types" && cd "$scratch/types"
printf '{"private":true,"type":"module"}\n' > package.json
npm install --ignore-scripts --no-audit --no-fund --loglevel=error \
  "$tarball" react@18 react-dom@18 @types/react@18 @types/react-dom@18 typescript@5
# tsconfig.<resolution>.json for each module resolution: module and moduleResolution
write_tsconfig() { # name module moduleResolution
  cat > "tsconfig.$1.json" <<EOF
{
  "compilerOptions": {
    "target": "ES2020",
    "lib": ["DOM", "DOM.Iterable", "ES2020"],
    "module": "$2",
    "moduleResolution": "$3",
    "jsx": "react-jsx",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": false,
    "noEmit": true,
    "types": []
  },
  "files": ["app.tsx"]
}
EOF
}
write_tsconfig bundler ESNext bundler
write_tsconfig node16 Node16 Node16
write_tsconfig node ESNext node
cat > app.tsx <<'EOF'
import { TemplateEditor, TemplateProvider, CHANNELS, type ElementalContent } from "@trycourier/react-designer";
// These lines fail (as unused directives) if the types collapse to `any`.
// @ts-expect-error a number is not ElementalContent
export const notContent: ElementalContent = 42;
// @ts-expect-error CHANNELS is an array, not a number
export const notChannels: number = CHANNELS;
export const App = () => (
  <TemplateProvider templateId="t" tenantId="x" token="dummy">
    <TemplateEditor />
  </TemplateProvider>
);
EOF
# Third-party declarations can have their own errors (monaco-editor does), so
# only errors in the app or in react-designer's declarations fail the check.
failed=0
for resolution in bundler node16 node; do
  npx tsc -p "tsconfig.$resolution.json" > "tsc.$resolution.log" 2>&1 || true
  if grep -E "^(app\.tsx|node_modules/@trycourier/react-designer/)" "tsc.$resolution.log"; then
    echo "FAIL ($resolution): type errors in the app or in react-designer's declarations"
    failed=1
  else
    echo "PASS ($resolution): react-designer declarations type-check with skipLibCheck: false"
  fi
done
exit "$failed"
