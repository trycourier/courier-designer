import { describe, expect, it } from "vitest";
import type { ElementalContent } from "@/types/elemental.types";
import { hasCanvasHome } from "../canvasIssues";
import { collectTemplateIssues, PUSH_TITLE_MAX_LENGTH } from "../templateIssues";

const push = (elements: unknown[]): ElementalContent =>
  JSON.parse(
    JSON.stringify({
      version: "2022-01-01",
      elements: [{ type: "channel", channel: "push", elements }],
    })
  );

const meta = (title: string, locales?: Record<string, { title?: string }>) => ({
  type: "meta",
  title,
  ...(locales ? { locales } : {}),
});

const body = { type: "text", content: "Track it in the app." };

const longTitle = (content: ElementalContent) =>
  collectTemplateIssues(content).filter((issue) => issue.code === "push-long-title");

const chars = (n: number) => "a".repeat(n);

describe("push title longer than phones show", () => {
  it("allows a title at the limit", () => {
    expect(PUSH_TITLE_MAX_LENGTH).toBe(50);
    expect(longTitle(push([meta(chars(50)), body]))).toEqual([]);
  });

  it("warns one character past the limit, on the title", () => {
    const issues = longTitle(push([meta(chars(51)), body]));

    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatchObject({
      severity: "warning",
      channel: "push",
      field: "title",
      elementIndex: 0,
    });
    expect(issues[0].locale).toBeUndefined();
    expect(issues[0].message).toContain("it has 51");
    expect(hasCanvasHome(issues[0], "push")).toBe(true);
  });

  it("warns for the whole message pasted into the title (SUP-854)", () => {
    const pasted =
      "Votre paiement a été reçu et votre facture du mois de novembre est maintenant disponible dans l'application.";
    expect(longTitle(push([meta(pasted)]))).toHaveLength(1);
  });

  it("leaves variables out of the count", () => {
    const title = `Hi {{data.first_name}}, ${chars(40)}`;
    expect(longTitle(push([meta(title), body]))).toEqual([]);
  });

  it("leaves triple-stash variables out too", () => {
    expect(longTitle(push([meta(`{{{data.html}}}${chars(50)}`), body]))).toEqual([]);
  });

  it("ignores surrounding whitespace", () => {
    expect(longTitle(push([meta(`  ${chars(50)}  `), body]))).toEqual([]);
  });

  it("counts an emoji as one character", () => {
    expect(longTitle(push([meta(`${chars(49)}🚚`), body]))).toEqual([]);
  });

  it("checks each translated title on its own", () => {
    const issues = longTitle(
      push([meta("Payment received", { fr_CA: { title: chars(60) }, es: { title: "Pago" } }), body])
    );

    expect(issues).toHaveLength(1);
    expect(issues[0].locale).toBe("fr_CA");
    expect(issues[0].message).toContain("it has 60");
    expect(hasCanvasHome(issues[0], "push")).toBe(false);
    expect(hasCanvasHome(issues[0], "push", "fr_CA")).toBe(true);
  });

  it("points at the meta wherever it sits", () => {
    const issues = longTitle(push([body, meta(chars(51))]));
    expect(issues[0].elementIndex).toBe(1);
  });

  it("says nothing for a push with no title", () => {
    expect(longTitle(push([body]))).toEqual([]);
  });

  it("only checks push", () => {
    const inbox: ElementalContent = JSON.parse(
      JSON.stringify({
        version: "2022-01-01",
        elements: [{ type: "channel", channel: "inbox", elements: [meta(chars(80)), body] }],
      })
    );
    expect(longTitle(inbox)).toEqual([]);
  });
});
