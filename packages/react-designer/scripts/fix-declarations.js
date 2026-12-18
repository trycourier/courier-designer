// Makes the emitted .d.ts files resolvable from a consumer's node_modules.
//
// tsc copies import specifiers into declarations verbatim, so the `@/...` path
// alias from tsconfig.json and extensionless relative imports end up in dist.
// Consumers don't have the alias: every `@/...` import is a TS2307 error with
// skipLibCheck off, and with it on the imported types silently become `any`.
// Under moduleResolution node16/nodenext, extensionless relative imports fail
// too (TS2834), because the package is "type": "module".
//
// This rewrites every import in dist/**/*.d.ts to an explicit relative path
// ending in .js (`./foo.js` or `./foo/index.js`), which TypeScript maps back to
// the .d.ts under every moduleResolution mode. It throws if an import points at
// a declaration that was not emitted.
import fs from "fs";
import path from "path";

const COMMENT_LINE = /^\s*(\*|\/\/|\/\*)/;
const SPECIFIER = /(\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)(["'])([^"'\n]+)\2/g;

const listDeclarations = (dir, skip) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return skip.includes(full) ? [] : listDeclarations(full, skip);
    return entry.name.endsWith(".d.ts") ? [full] : [];
  });

const toImportPath = (fromFile, targetFile) => {
  const relative = path.relative(path.dirname(fromFile), targetFile).split(path.sep).join("/");
  return relative.startsWith(".") ? relative : `./${relative}`;
};

// Map an import target (without extension) to the emitted .js path it should name.
const resolveTarget = (target) => {
  const base = target.replace(/\.js$/, "");
  if (fs.existsSync(`${base}.d.ts`)) return `${base}.js`;
  if (fs.existsSync(path.join(base, "index.d.ts"))) return path.join(base, "index.js");
  return null;
};

/**
 * @param {string} distDir root of the emitted declarations (mirrors src/)
 * @param {{ skip?: string[] }} [options] directories under distDir to leave alone
 * @returns {{ files: number, rewritten: number }}
 */
export const fixDeclarations = (distDir, { skip = [] } = {}) => {
  const root = path.resolve(distDir);
  const files = listDeclarations(
    root,
    skip.map((dir) => path.resolve(root, dir))
  );
  const unresolved = [];
  let rewritten = 0;

  for (const file of files) {
    const source = fs.readFileSync(file, "utf8");
    const rewriteLine = (line) =>
      line.replace(SPECIFIER, (match, prefix, quote, specifier) => {
        let target;
        if (specifier.startsWith("@/")) target = path.join(root, specifier.slice(2));
        else if (
          specifier.startsWith("./") ||
          specifier.startsWith("../") ||
          specifier === "." ||
          specifier === ".."
        )
          target = path.resolve(path.dirname(file), specifier);
        else return match; // a package import

        const resolved = resolveTarget(target);
        if (!resolved) {
          unresolved.push(`${path.relative(root, file)}: ${specifier}`);
          return match;
        }
        const next = toImportPath(file, resolved);
        if (next === specifier) return match;
        rewritten += 1;
        return `${prefix}${quote}${next}${quote}`;
      });
    // Leave doc comments alone: their examples are prose, not imports.
    const output = source
      .split("\n")
      .map((line) => (COMMENT_LINE.test(line) ? line : rewriteLine(line)))
      .join("\n");
    if (output !== source) fs.writeFileSync(file, output);
  }

  if (unresolved.length > 0) {
    throw new Error(
      `Declarations import files that were not emitted:\n  ${unresolved.join("\n  ")}`
    );
  }
  return { files: files.length, rewritten };
};

/**
 * Copies every .d.ts under distDir into destDir, keeping the tree. Used for dist/cjs, whose
 * package.json scopes the copies as CommonJS declarations for `require` consumers.
 * @param {string} distDir
 * @param {string} destDir directory under distDir to copy into
 * @param {{ skip?: string[] }} [options] directories under distDir not to copy
 * @returns {number} files copied
 */
export const copyDeclarations = (distDir, destDir, { skip = [] } = {}) => {
  const root = path.resolve(distDir);
  const dest = path.resolve(root, destDir);
  const files = listDeclarations(root, [dest, ...skip.map((dir) => path.resolve(root, dir))]);
  for (const file of files) {
    const target = path.join(dest, path.relative(root, file));
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.copyFileSync(file, target);
  }
  return files.length;
};
