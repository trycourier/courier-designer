import { afterEach, beforeEach, describe, expect, it } from "vitest";
import fs from "fs";
import os from "os";
import path from "path";
import { copyDeclarations, fixDeclarations } from "./fix-declarations.js";

let dist;
const write = (file, contents) => {
  const full = path.join(dist, file);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, contents);
};
const read = (file) => fs.readFileSync(path.join(dist, file), "utf8");

beforeEach(() => {
  dist = fs.mkdtempSync(path.join(os.tmpdir(), "fix-declarations-"));
  write("store.d.ts", "export type ChannelType = string;\n");
  write("types/index.d.ts", "export type ElementalContent = { version: string };\n");
  write("components/ui/Tooltip/index.d.ts", 'export * from "./Tooltip";\n');
  write("components/ui/Tooltip/Tooltip.d.ts", "export declare const Tooltip: () => null;\n");
});

afterEach(() => {
  fs.rmSync(dist, { recursive: true, force: true });
});

describe("fixDeclarations", () => {
  it("rewrites @/ aliases to relative paths with explicit .js extensions", () => {
    write(
      "index.d.ts",
      [
        'export type { ChannelType } from "@/store";',
        'export type { ElementalContent } from "@/types";',
        'export { Tooltip } from "@/components/ui/Tooltip";',
        'export declare const x: import("@/types").ElementalContent;',
      ].join("\n")
    );

    fixDeclarations(dist);

    expect(read("index.d.ts")).toBe(
      [
        'export type { ChannelType } from "./store.js";',
        'export type { ElementalContent } from "./types/index.js";',
        'export { Tooltip } from "./components/ui/Tooltip/index.js";',
        'export declare const x: import("./types/index.js").ElementalContent;',
      ].join("\n")
    );
    expect(read("components/ui/Tooltip/index.d.ts")).toBe('export * from "./Tooltip.js";\n');
  });

  it("resolves aliases and parent paths from nested files", () => {
    write(
      "components/ui/Tooltip/Other.d.ts",
      'import type { ChannelType } from "@/store";\nimport type { ElementalContent } from "../../../types";\n'
    );

    fixDeclarations(dist);

    expect(read("components/ui/Tooltip/Other.d.ts")).toBe(
      'import type { ChannelType } from "../../../store.js";\nimport type { ElementalContent } from "../../../types/index.js";\n'
    );
  });

  it("leaves package imports, doc comments and skipped directories alone", () => {
    const source = [
      'import type { Editor } from "@tiptap/react";',
      "/**",
      ' * @example import { x } from "./not-emitted";',
      " */",
      'export declare const y: import("react").ReactNode;',
    ].join("\n");
    write("a.d.ts", source);
    write("cjs/index.d.ts", 'export * from "@/missing";\n');

    fixDeclarations(dist, { skip: ["cjs"] });

    expect(read("a.d.ts")).toBe(source);
    expect(read("cjs/index.d.ts")).toBe('export * from "@/missing";\n');
  });

  it("fails when a declaration imports a file that was not emitted", () => {
    write("index.d.ts", 'export * from "@/missing";\n');

    expect(() => fixDeclarations(dist)).toThrow(/index\.d\.ts: @\/missing/);
  });
});

describe("copyDeclarations", () => {
  it("mirrors the declaration tree into the target, skipping it and the given directories", () => {
    write("esm/index.d.ts", "export {};\n");
    write("cjs/stale.txt", "");

    const copied = copyDeclarations(dist, "cjs", { skip: ["esm"] });

    expect(copied).toBe(4);
    expect(read("cjs/store.d.ts")).toBe(read("store.d.ts"));
    expect(read("cjs/components/ui/Tooltip/Tooltip.d.ts")).toBe(
      read("components/ui/Tooltip/Tooltip.d.ts")
    );
    expect(fs.existsSync(path.join(dist, "cjs/esm/index.d.ts"))).toBe(false);
  });
});
