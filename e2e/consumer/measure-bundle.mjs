// Usage: node measure-bundle.mjs <host> <assetsDir> <out.json>
// Sums raw and gzip bytes of the host's client JS/CSS, and of the files that
// carry the designer (Vite: its manualChunk; Next: chunks with designer markers).
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const [host, assetsDir, outFile] = process.argv.slice(2);

const walk = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? walk(p) : [p];
  });

// Strings that only the designer's code/CSS contains.
const JS_MARKER = "theme-container";
const CSS_MARKER = ".courier-flex";

const isDesigner = (file, content) => {
  if (path.basename(file).startsWith("courier-designer")) return true;
  return file.endsWith(".js") ? content.includes(JS_MARKER) : content.includes(CSS_MARKER);
};

const empty = () => ({ raw: 0, gzip: 0, files: 0 });
const totals = { js: empty(), css: empty() };
const designer = { js: empty(), css: empty() };

for (const file of walk(assetsDir)) {
  const kind = file.endsWith(".js") ? "js" : file.endsWith(".css") ? "css" : null;
  if (!kind) continue;
  const buf = fs.readFileSync(file);
  const size = { raw: buf.length, gzip: zlib.gzipSync(buf, { level: 9 }).length };
  for (const bucket of isDesigner(file, buf.toString("utf8")) ? [totals, designer] : [totals]) {
    bucket[kind].raw += size.raw;
    bucket[kind].gzip += size.gzip;
    bucket[kind].files += 1;
  }
}

const all = fs.existsSync(outFile) ? JSON.parse(fs.readFileSync(outFile, "utf8")) : {};
all[host] = { designer, total: totals };
fs.writeFileSync(outFile, JSON.stringify(all, null, 2) + "\n");

const kb = (n) => `${(n / 1024).toFixed(1)} kB`;
console.log(
  `${host}: designer JS ${kb(designer.js.raw)} (${kb(designer.js.gzip)} gz), ` +
    `CSS ${kb(designer.css.raw)} (${kb(designer.css.gzip)} gz); ` +
    `total JS ${kb(totals.js.raw)}, CSS ${kb(totals.css.raw)}`
);
