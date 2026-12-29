import { execSync } from 'child_process';
import * as esbuild from "esbuild";
import { dirname } from 'path';
import { fileURLToPath } from 'url';
import { getCjsBuildOptions, getEsmBuildOptions } from './config/build-config.js';
import { processCss } from './scripts/css-processor.js';
import { copyDeclarations, fixDeclarations } from './scripts/fix-declarations.js';
import fs from 'fs';
import path from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const isWatch = process.argv.includes("--watch");
const isAnalyze = process.argv.includes("--analyze");

const generateTheme = async () => {
  try {
    console.log("🎨 Generating theme...");
    execSync('node scripts/generate-theme.js', { stdio: 'inherit' });
    console.log("✅ Theme generated successfully");
  } catch (error) {
    console.error("Error generating theme:", error);
    throw error;
  }
};

// Get external dependencies from package.json
const getExternalDeps = () => {
  try {
    const packageJsonPath = path.resolve(__dirname, 'package.json');
    const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));

    // Combine dependencies and peerDependencies
    const deps = [
      ...Object.keys(packageJson.dependencies || {}),
      ...Object.keys(packageJson.peerDependencies || {})
    ];

    // Ensure React and ReactDOM are always external
    if (!deps.includes('react')) deps.push('react');
    if (!deps.includes('react-dom')) deps.push('react-dom');

    // Add tippy.js dependencies
    deps.push('@tippyjs/react');
    deps.push('@tippyjs/react/headless');
    // ProseMirror stays external so a stray `prosemirror-*` import is never bundled
    // as a second copy (ProseMirror breaks with two). Source imports it through
    // `@tiptap/pm/*`; assertExternalsAreDeclared() fails the build if a bare
    // `prosemirror-*` import reaches the output, since consumers can't resolve it.
    deps.push('prosemirror-model');
    deps.push('prosemirror-state');
    deps.push('prosemirror-transform');
    deps.push('prosemirror-view');

    // Remove @atlaskit/pragmatic-drag-and-drop packages from externals
    // These need to be bundled because their entry point files have relative imports
    // that don't work when externalized in ESM
    const pragmaticDndPackages = [
      '@atlaskit/pragmatic-drag-and-drop',
      '@atlaskit/pragmatic-drag-and-drop-hitbox',
    ];
    // date-fns 2 / date-fns-tz 1 ship ESM only under `module`, with no `exports`,
    // so Node's ESM loader falls back to CJS and loses the named exports.
    // Bundling also pins the exact versions the renderer uses.
    // Bundle the resolver so its Zod imports resolve from Designer's package.
    const bundledPackages = [...pragmaticDndPackages, 'date-fns', 'date-fns-tz', '@hookform/resolvers'];
    const filteredDeps = deps.filter(dep => {
      return !bundledPackages.some(pkg => dep === pkg || dep.startsWith(`${pkg}/`) || (pkg.startsWith('@atlaskit') && dep.startsWith(pkg)));
    });

    console.log("📦 External dependencies:", filteredDeps);
    return filteredDeps;
  } catch (error) {
    console.error("Error parsing package.json:", error);
    // Fallback to essential externals if package.json can't be read
    return ['react', 'react-dom', '@tippyjs/react', '@tippyjs/react/headless'];
  }
};

// Every bare import left in the bundle must resolve from the consumer's install,
// which only holds our dependencies and peerDependencies. Anything else works in
// this monorepo through hoisting and fails under pnpm, Yarn PnP or a clean npm tree.
const assertExternalsAreDeclared = (results) => {
  const packageJson = JSON.parse(fs.readFileSync(path.resolve(__dirname, 'package.json'), 'utf8'));
  const declared = new Set([
    ...Object.keys(packageJson.dependencies || {}),
    ...Object.keys(packageJson.peerDependencies || {}),
  ]);
  const packageName = (specifier) =>
    specifier.startsWith('@') ? specifier.split('/').slice(0, 2).join('/') : specifier.split('/')[0];

  const undeclared = new Set();
  for (const result of results) {
    for (const output of Object.values(result.metafile.outputs)) {
      for (const { path: specifier, external } of output.imports) {
        if (!external || specifier.startsWith('.') || specifier.startsWith('/')) continue;
        if (specifier.startsWith('node:') || specifier.endsWith('.css')) continue;
        if (!declared.has(packageName(specifier))) undeclared.add(specifier);
      }
    }
  }
  if (undeclared.size > 0) {
    throw new Error(
      `The bundle imports packages that are not in dependencies or peerDependencies: ${[...undeclared].sort().join(', ')}. ` +
        'Declare them, or import ProseMirror through @tiptap/pm/*.'
    );
  }
};

// Main build function
const build = async () => {
  try {
    console.log("🏗️  Building package...");

    // Generate theme first
    await generateTheme();
    console.log("✅ Theme generation completed");

    // Process CSS next
    await processCss(__dirname);
    console.log("✅ CSS processing completed");

    // Get external dependencies
    const externalDeps = getExternalDeps();

    // Get build configurations with external deps
    const esmBuildOptions = getEsmBuildOptions(externalDeps);
    const cjsBuildOptions = getCjsBuildOptions(externalDeps);

    if (isWatch) {
      const ctx = await esbuild.context(esmBuildOptions);
      await ctx.watch();
      console.log("👀 Watching for changes...");
    } else {
      const esmResult = await esbuild.build(esmBuildOptions);
      console.log("✅ ESM build completed");

      const cjsResult = await esbuild.build(cjsBuildOptions);
      console.log("✅ CJS build completed");

      assertExternalsAreDeclared([esmResult, cjsResult]);
      console.log("✅ Bundle imports only declared dependencies");

      // Runs last: tsc and the d.ts plugin have both written dist/**/*.d.ts by now.
      const { files, rewritten } = fixDeclarations(path.resolve(__dirname, 'dist'), {
        skip: ['esm', 'cjs'],
      });
      console.log(`✅ Declarations made portable (${rewritten} imports in ${files} files)`);

      // The package is "type": "module", so without this Node parses the CommonJS
      // build in dist/cjs as ESM and `require()` throws "module is not defined in
      // ES module scope". The nested package.json scopes dist/cjs back to CommonJS,
      // and a copy of the declarations there gives `require` consumers CommonJS
      // types (exports["."].require.types) instead of ESM ones (TS1479).
      const distDir = path.resolve(__dirname, 'dist');
      fs.writeFileSync(
        path.join(distDir, 'cjs', 'package.json'),
        `${JSON.stringify({ type: 'commonjs' }, null, 2)}\n`
      );
      const copied = copyDeclarations(distDir, 'cjs', { skip: ['esm'] });
      console.log(`✅ CommonJS scope written (dist/cjs/package.json, ${copied} declarations)`);

      if (isAnalyze) {
        const text = await esbuild.analyzeMetafile(esmResult.metafile);
        console.log("\nBundle analysis:", text);
      }

      console.log("✨ Build completed successfully!");
    }
  } catch (error) {
    console.error("Build failed:", error);
    process.exit(1);
  }
};

build();