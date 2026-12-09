import { test, expect, type Page } from "@playwright/test";
import { setupMockedTest, mockTemplateDataSamples } from "./template-test-utils";

/**
 * E2E tests for `@trycourier/react-designer/styles.scoped.css`.
 *
 * The test page renders plain host elements beside a TemplateEditor and loads
 * either the scoped stylesheet or, with `?styles=global`, the default one.
 * The scoped build must leave the host at browser defaults and style the
 * designer exactly as the default stylesheet does.
 */

const EDITOR = '[data-testid="email-editor"] .tiptap.ProseMirror';

async function openPage(page: Page, styles: "scoped" | "global") {
  await setupMockedTest(page, mockTemplateDataSamples.fullTemplate, { skipNavigation: true });
  await page.goto(`/scoped-styles.html${styles === "global" ? "?styles=global" : ""}`, {
    waitUntil: "domcontentloaded",
  });
  await page.waitForSelector(EDITOR, { timeout: 15000 });
  await page.waitForTimeout(1000);
}

const hostStyles = (page: Page) =>
  page.evaluate(() => {
    const get = (testId: string) =>
      getComputedStyle(document.querySelector(`[data-testid="${testId}"]`)!);
    return {
      bodyMargin: getComputedStyle(document.body).margin,
      headingSize: get("host-heading").fontSize,
      headingWeight: get("host-heading").fontWeight,
      headingMargin: get("host-heading").marginTop,
      buttonBackground: get("host-button").backgroundColor,
      listStyle: get("host-list").listStyleType,
      listPadding: get("host-list").paddingLeft,
      hostEditorHeadingSize: get("host-prosemirror-heading").fontSize,
    };
  });

/** Computed styles of every element in the designer, in document order. */
const designerStyles = (page: Page) =>
  page.evaluate(() => {
    const props = [
      "display",
      "box-sizing",
      "font-family",
      "font-size",
      "font-weight",
      "line-height",
      "color",
      "background-color",
      "border-top-width",
      "border-top-style",
      "border-top-color",
      "padding-top",
      "padding-left",
      "margin-top",
      "margin-left",
      "list-style-type",
      "outline-color",
    ];
    const root = document.querySelector(".theme-container")!;
    return [root, ...Array.from(root.querySelectorAll("*"))].map((el) => {
      const style = getComputedStyle(el);
      const label = `${el.tagName.toLowerCase()}.${(el.getAttribute("class") || "").slice(0, 60)}`;
      return [label, ...props.map((prop) => `${prop}:${style.getPropertyValue(prop)}`)].join(" | ");
    });
  });

test.describe("styles.scoped.css", () => {
  test("leaves the host page at browser defaults", async ({ page }) => {
    await openPage(page, "scoped");
    expect(await hostStyles(page)).toEqual({
      bodyMargin: "8px",
      // Chrome's own default for an h1 inside <section>.
      headingSize: "24px",
      headingWeight: "700",
      headingMargin: "19.92px",
      buttonBackground: "rgb(239, 239, 239)",
      listStyle: "disc",
      listPadding: "40px",
      hostEditorHeadingSize: "24px",
    });
  });

  test("the default styles.css still restyles the host (unchanged behaviour)", async ({ page }) => {
    await openPage(page, "global");
    const host = await hostStyles(page);
    expect(host.bodyMargin).toBe("0px");
    expect(host.headingSize).not.toBe("24px");
    expect(host.buttonBackground).toBe("rgba(0, 0, 0, 0)");
  });

  test("styles the designer the same as the default stylesheet", async ({ page }) => {
    await openPage(page, "global");
    const global = await designerStyles(page);
    await openPage(page, "scoped");
    const scoped = await designerStyles(page);

    expect(scoped.length).toBe(global.length);
    const differences = scoped
      .map((line, index) =>
        line === global[index] ? null : { global: global[index], scoped: line }
      )
      .filter(Boolean);
    expect(differences).toEqual([]);
  });

  test("styles the designer's tooltips and popovers the same as the default stylesheet", async ({
    page,
  }) => {
    const portalStyles = async (styles: "scoped" | "global") => {
      await openPage(page, styles);
      const paragraph = page.locator(`${EDITOR} p`).first();
      await paragraph.click();
      await page.keyboard.type("Portal check");
      await page.keyboard.press("Shift+Home");
      const toolbar = page.locator('[data-testid="bubble-text-menu"], .tippy-box').first();
      await expect(toolbar).toBeVisible();

      const read = (selector: string) =>
        page.evaluate((sel) => {
          const el = document.querySelector(sel);
          if (!el) return null;
          const style = getComputedStyle(el);
          return [
            "background-color",
            "border-top-width",
            "border-top-style",
            "border-radius",
            "padding-top",
            "font-family",
            "font-size",
            "box-shadow",
          ].map((prop) => `${prop}:${style.getPropertyValue(prop)}`);
        }, selector);

      // A tooltip, rendered on document.body.
      await page.locator("button:has(svg.lucide-italic)").first().hover();
      const tooltipSelector = "[data-tippy-root][data-courier-portal] > span";
      await expect(page.locator(tooltipSelector).first()).toBeVisible();
      const tooltip = await read(tooltipSelector);

      // The colour popover.
      await page.locator("button").filter({ hasText: /^A$/ }).first().click();
      const popoverSelector = "[data-radix-popper-content-wrapper] [data-courier-portal]";
      await expect(page.locator(popoverSelector).first()).toBeVisible();
      return {
        tooltip,
        popover: await read(popoverSelector),
        swatch: await read(`${popoverSelector} button`),
      };
    };

    const global = await portalStyles("global");
    const scoped = await portalStyles("scoped");
    expect(scoped.tooltip).not.toBeNull();
    expect(scoped).toEqual(global);
  });
});
