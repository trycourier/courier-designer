// Usage: node check-lib-types.mjs <tsc log>
// Reads `tsc --skipLibCheck false` output for a consumer and fails on any error
// in the designer's shipped .d.ts that is not a known-issues.json class. Hosts
// build with skipLibCheck on (the scaffold default), which hides these errors and
// turns the affected exports into `any`.
import fs from "node:fs";

const [logFile] = process.argv.slice(2);
const knownPath = new URL("./known-issues.json", import.meta.url);
const known = JSON.parse(fs.readFileSync(knownPath, "utf8")).declarationErrors ?? [];

const errors = fs
  .readFileSync(logFile, "utf8")
  .split("\n")
  .filter((line) => /error TS\d+/.test(line));

const counts = new Map(known.map((k) => [k.id, 0]));
const unexpected = [];
for (const line of errors) {
  const hit = known.find((k) => new RegExp(k.pattern).test(line));
  if (hit) counts.set(hit.id, counts.get(hit.id) + 1);
  else unexpected.push(line);
}

for (const k of known) {
  const n = counts.get(k.id);
  console.log(n ? `known (${n}x): ${k.id} — ${k.summary}` : `note: ${k.id} no longer occurs; drop it from known-issues.json`);
}
if (unexpected.length) {
  console.error(`FAIL: ${unexpected.length} new declaration error(s):`);
  for (const line of unexpected.slice(0, 30)) console.error(`  ${line}`);
  process.exit(1);
}
console.log(`PASS: ${errors.length} declaration errors, all known`);
