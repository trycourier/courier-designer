// Every bare import left in the built bundle must be a declared dependency or
// peer: anything else only resolves through hoisting luck in the host's
// node_modules (and fails under pnpm without hoisting or Yarn PnP).
import fs from "node:fs";
import path from "node:path";

const pkgDir = process.argv[2];
const knownPath = new URL("./known-issues.json", import.meta.url);
const known = new Set(JSON.parse(fs.readFileSync(knownPath, "utf8")).undeclaredImports ?? []);

const pkg = JSON.parse(fs.readFileSync(path.join(pkgDir, "package.json"), "utf8"));
const declared = new Set([
  ...Object.keys(pkg.dependencies ?? {}),
  ...Object.keys(pkg.peerDependencies ?? {}),
]);

const packageName = (spec) =>
  spec.startsWith("@") ? spec.split("/").slice(0, 2).join("/") : spec.split("/")[0];

// Minified code has strings like `" from ",t,"`; keep only package-shaped specs.
const PACKAGE_SPEC = /^(@[a-z0-9][\w.-]*\/)?[a-z0-9][\w.-]*(\/[\w.\/-]*)?$/i;

const files = ["dist/esm/index.js", "dist/cjs/index.js"].map((f) => path.join(pkgDir, f));
const specs = new Set();
for (const file of files) {
  const code = fs.readFileSync(file, "utf8");
  const patterns = [
    /\bfrom\s*["']([^"'./][^"']*)["']/g,
    /\bimport\s*\(\s*["']([^"'./][^"']*)["']\s*\)/g,
    /\bimport\s*["']([^"'./][^"']*)["']/g,
    /\brequire\(\s*["']([^"'./][^"']*)["']\s*\)/g,
  ];
  for (const re of patterns) {
    for (const m of code.matchAll(re)) if (PACKAGE_SPEC.test(m[1])) specs.add(m[1]);
  }
}

const nodeBuiltin = (name) => name.startsWith("node:");
const undeclared = [...new Set([...specs].map(packageName))]
  .filter((name) => !nodeBuiltin(name) && !declared.has(name))
  .sort();

const unexpected = undeclared.filter((name) => !known.has(name));
const knownHit = undeclared.filter((name) => known.has(name));

if (knownHit.length) {
  console.log(`known undeclared imports (see known-issues.json): ${knownHit.join(", ")}`);
}
for (const name of known) {
  if (!undeclared.includes(name)) console.log(`note: ${name} is no longer undeclared; drop it from known-issues.json`);
}
if (unexpected.length) {
  console.error(`FAIL: built bundle imports packages missing from dependencies/peerDependencies: ${unexpected.join(", ")}`);
  process.exit(1);
}
console.log(`PASS: ${specs.size} bare import specifiers, all declared (or known)`);
