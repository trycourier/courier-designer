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
    expect(PUSH_TITLE_MAX_LENGTH).toBe(60);
    expect(longTitle(push([meta(chars(60)), body]))).toEqual([]);
  });

  it("warns one character past the limit, on the title", () => {
    const issues = longTitle(push([meta(chars(61)), body]));

    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatchObject({
      severity: "warning",
      channel: "push",
      field: "title",
      elementIndex: 0,
    });
    expect(issues[0].locale).toBeUndefined();
    expect(issues[0].message).toContain("it has 61");
    expect(hasCanvasHome(issues[0], "push")).toBe(true);
  });

  it("warns for the whole message pasted into the title", () => {
    const pasted =
      "Votre paiement a été reçu et votre facture du mois de novembre est maintenant disponible dans l'application.";
    expect(longTitle(push([meta(pasted)]))).toHaveLength(1);
  });

  it("leaves variables out of the count", () => {
    const title = `Hi {{data.first_name}}, ${chars(55)}`;
    expect(longTitle(push([meta(title), body]))).toEqual([]);
  });

  it("leaves triple-stash variables out too", () => {
    expect(longTitle(push([meta(`{{{data.html}}}${chars(60)}`), body]))).toEqual([]);
  });

  it("ignores surrounding whitespace", () => {
    expect(longTitle(push([meta(`  ${chars(60)}  `), body]))).toEqual([]);
  });

  it("counts an emoji as one character", () => {
    expect(longTitle(push([meta(`${chars(59)}🚚`), body]))).toEqual([]);
  });

  it("checks each translated title on its own", () => {
    const issues = longTitle(
      push([meta("Payment received", { fr_CA: { title: chars(70) }, es: { title: "Pago" } }), body])
    );

    expect(issues).toHaveLength(1);
    expect(issues[0].locale).toBe("fr_CA");
    expect(issues[0].message).toContain("it has 70");
    expect(hasCanvasHome(issues[0], "push")).toBe(false);
    expect(hasCanvasHome(issues[0], "push", "fr_CA")).toBe(true);
  });

  it("points at the meta wherever it sits", () => {
    const issues = longTitle(push([body, meta(chars(61))]));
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

  // The conditional title example from the Elemental `meta` docs: its French
  // branches are 38 and 21 characters, and only one renders.
  it("counts the longest branch of a conditional title, not their sum", () => {
    const fr =
      '{{#if (condition data.use_case "==" "limit_increase")}}Votre augmentation de limite est prête{{else}}Votre offre est prête{{/if}}';
    expect(longTitle(push([meta("Your offer is ready", { fr: { title: fr } }), body]))).toEqual([]);
  });

  it("warns when one branch alone is too long, and reports that branch", () => {
    const title = `{{#if data.vip}}${chars(61)}{{else}}Short{{/if}}`;
    const issues = longTitle(push([meta(title), body]));
    expect(issues).toHaveLength(1);
    expect(issues[0].message).toContain("it has 61");
  });

  it("counts the longest of several else-if branches, nested ones included", () => {
    const title = `{{#if a}}${chars(10)}{{else if b}}${chars(30)}{{#unless c}}${chars(31)}{{/unless}}{{else}}${chars(5)}{{/if}}`;
    expect(longTitle(push([meta(title), body]))).toHaveLength(1);
    expect(longTitle(push([meta(title.replace(chars(31), chars(30))), body]))).toEqual([]);
  });

  it("leaves out a comment, even one wrapping a variable", () => {
    const title = `Your order shipped {{!-- TODO: was {{data.old_name}} until the rename of the field, keep for now --}}`;
    expect(longTitle(push([meta(title), body]))).toEqual([]);
  });

  it("is not thrown by a string argument containing closing braces", () => {
    const title = `{{#if (condition data.x "==" "}}")}}${chars(40)}{{else}}${chars(40)}{{/if}}`;
    expect(longTitle(push([meta(title), body]))).toEqual([]);
  });
});
