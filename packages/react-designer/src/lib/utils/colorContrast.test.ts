import { describe, expect, it } from "vitest";
import { compositeOver, contrastRatio, parseCssColor, relativeLuminance } from "./colorContrast";

const ratio = (fg: string, bg: string) => contrastRatio(parseCssColor(fg)!, parseCssColor(bg)!);

describe("parseCssColor", () => {
  it.each([
    ["#fff", { r: 255, g: 255, b: 255, a: 1 }],
    ["#ffff", { r: 255, g: 255, b: 255, a: 1 }],
    ["#00000080", { r: 0, g: 0, b: 0, a: 128 / 255 }],
    ["#F40009", { r: 244, g: 0, b: 9, a: 1 }],
    ["rgb(0, 123, 255)", { r: 0, g: 123, b: 255, a: 1 }],
    ["rgba(0,0,0,0.5)", { r: 0, g: 0, b: 0, a: 0.5 }],
    ["rgb(0 0 0 / 50%)", { r: 0, g: 0, b: 0, a: 0.5 }],
    ["rgb(100%, 0%, 0%)", { r: 255, g: 0, b: 0, a: 1 }],
    ["hsl(0, 0%, 100%)", { r: 255, g: 255, b: 255, a: 1 }],
    ["hsla(120deg 100% 25% / 1)", { r: 0, g: 127.5, b: 0, a: 1 }],
    ["white", { r: 255, g: 255, b: 255, a: 1 }],
    ["LightGray", { r: 211, g: 211, b: 211, a: 1 }],
    ["transparent", { r: 0, g: 0, b: 0, a: 0 }],
  ])("reads %s", (input, expected) => {
    const parsed = parseCssColor(input)!;
    expect(parsed.r).toBeCloseTo(expected.r, 1);
    expect(parsed.g).toBeCloseTo(expected.g, 1);
    expect(parsed.b).toBeCloseTo(expected.b, 1);
    expect(parsed.a).toBeCloseTo(expected.a, 3);
  });

  it.each([
    "{{data.color}}",
    "{brand.colors.primary}",
    "var(--x)",
    "currentColor",
    "#12",
    "#ggg",
    "rgb(1, 2)",
    "notacolor",
    "",
  ])("returns null for %s", (input) => {
    expect(parseCssColor(input)).toBeNull();
  });
});

describe("contrastRatio", () => {
  it("matches WCAG's known pairs", () => {
    expect(ratio("#000", "#fff")).toBeCloseTo(21, 5);
    expect(ratio("#fff", "#fff")).toBeCloseTo(1, 5);
    expect(ratio("#777", "#fff")).toBeCloseTo(4.48, 2);
    expect(ratio("#767676", "#ffffff")).toBeCloseTo(4.54, 2);
    expect(ratio("#007bff", "#ffffff")).toBeCloseTo(3.98, 2);
    expect(ratio("#a3a3a3", "#ffffff")).toBeCloseTo(2.52, 2);
  });

  it("is symmetric", () => {
    expect(ratio("#fff", "#333")).toBeCloseTo(ratio("#333", "#fff"), 10);
  });

  it("blends a translucent foreground over the background first", () => {
    // Half-transparent black on white reads as #808080.
    expect(ratio("rgba(0,0,0,0.5)", "#fff")).toBeCloseTo(ratio("#808080", "#fff"), 1);
    expect(ratio("rgba(0,0,0,0)", "#fff")).toBeCloseTo(1, 5);
  });
});

describe("compositeOver", () => {
  it("returns the top colour when it is opaque", () => {
    const top = parseCssColor("#123456")!;
    expect(compositeOver(top, parseCssColor("#fff")!)).toEqual(top);
  });

  it("mixes a translucent layer with what is under it", () => {
    const mixed = compositeOver(parseCssColor("rgba(255,255,255,0.5)")!, parseCssColor("#000")!);
    expect(mixed.r).toBeCloseTo(127.5, 5);
    expect(mixed.a).toBe(1);
  });
});

describe("relativeLuminance", () => {
  it("is 0 for black and 1 for white", () => {
    expect(relativeLuminance(parseCssColor("#000")!)).toBe(0);
    expect(relativeLuminance(parseCssColor("#fff")!)).toBeCloseTo(1, 10);
  });
});
