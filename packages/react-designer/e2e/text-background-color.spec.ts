import { test, expect, type Page } from "@playwright/test";
import { setupMockedTest, mockTemplateDataSamples } from "./template-test-utils";

/**
 * "Background color": Elemental `background_color` on a string run
 * (courier-designer#250).
 *
 * The button sits next to Text color, behind `emailFormattingEnabled` like the
 * per-run text size, and follows the same keyboard pattern: Alt+F10 into the
 * toolbar, arrows to the button, Enter opens the picker with focus inside, a
 * swatch or "none" closes it and hands focus back.
 */

const EDITOR = '[data-testid="email-editor"] .tiptap.ProseMirror';
const TOOLBAR = '[role="toolbar"][aria-label="Text formatting"]';
const BG_BUTTON = `${TOOLBAR} button[aria-label="Background color"]`;
const BG_RUN = `${EDITOR} span[style*="background-color"]`;

const activeLabel = (page: Page) =>
  page.evaluate(() => document.activeElement?.getAttribute("aria-label") ?? null);

async function selectTypedText(page: Page, text: string) {
  const paragraph = page.locator(`${EDITOR} p`).first();
  await paragraph.click();
  await page.keyboard.type(text);
  await page.keyboard.press("Shift+Home");
  await expect(page.locator(TOOLBAR)).toBeVisible();
}

async function openWithFormatting(page: Page, templateData: unknown) {
  await setupMockedTest(page, templateData, { skipNavigation: true });
  await page.goto("/test-app?emailFormatting=1", { waitUntil: "domcontentloaded" });
  await page.waitForSelector(EDITOR, { timeout: 15000 });
  await page.waitForTimeout(1000);
}

/** Collect the Elemental each autosave (SaveNotification) request carries. */
function captureSaves(page: Page): string[] {
  const saves: string[] = [];
  page.on("request", (request) => {
    const body = request.postData();
    if (body && body.includes("SaveNotification")) saves.push(body);
  });
  return saves;
}

test.describe("Text background color", () => {
  test.describe("with email formatting enabled", () => {
    test.beforeEach(async ({ page }) => {
      await openWithFormatting(page, mockTemplateDataSamples.emptyTemplate);
    });

    test("is picked from the keyboard, saved, and reset with none", async ({ page }) => {
      const saves = captureSaves(page);
      await selectTypedText(page, "1 December");

      await page.keyboard.press("Alt+F10");
      for (let i = 0; i < 12 && (await activeLabel(page)) !== "Background color"; i++) {
        await page.keyboard.press("ArrowRight");
      }
      expect(await activeLabel(page)).toBe("Background color");

      // Opening from the keyboard moves focus into the picker.
      await page.keyboard.press("Enter");
      await expect.poll(() => activeLabel(page)).toBe("Hex color");

      // The reset sits before the swatches only once a background color is set, so the
      // first Tab lands on the first preset: yellow.
      await page.keyboard.press("Tab");
      expect((await activeLabel(page))?.toUpperCase()).toBe("#FFF59D");
      await page.keyboard.press("Enter");

      await expect(page.locator(BG_RUN)).toHaveText("1 December");
      await expect(page.locator(BG_RUN)).toHaveAttribute(
        "style",
        /background-color: (#FFF59D|rgb\(255, 245, 157\))/i
      );
      await expect(page.locator('[aria-label="Hex color"]')).toHaveCount(0);
      await expect.poll(() => activeLabel(page)).toBe("Background color");

      // Autosave writes it to the string run.
      await expect
        .poll(
          () => saves.some((body) => /\\?"background_color\\?":\s*\\?"#FFF59D\\?"/i.test(body)),
          {
            timeout: 15000,
          }
        )
        .toBe(true);

      // Reopen and choose "none".
      await page.keyboard.press("Enter");
      await expect.poll(() => activeLabel(page)).toBe("Hex color");
      const reset = page.getByRole("button", { name: "Reset to none" });
      await reset.focus();
      await page.keyboard.press("Enter");

      await expect(page.locator(BG_RUN)).toHaveCount(0);
      await expect(page.locator(EDITOR)).toContainText("1 December");
      await expect.poll(() => activeLabel(page)).toBe("Background color");

      // The selection is intact for the next command.
      await page.keyboard.press("Escape");
      expect(await page.evaluate(() => window.getSelection()?.toString())).toBe("1 December");
    });

    test("is picked with the pointer and keeps other formatting", async ({ page }) => {
      await selectTypedText(page, "Friday");
      await page.locator(`${TOOLBAR} button[aria-label="Italic"]`).click();

      // Named "Background color" in its tooltip, next to Text color.
      await page.locator(BG_BUTTON).hover();
      await expect(
        page.locator("[data-tippy-root]").filter({ hasText: "Background color" })
      ).toBeVisible();

      await page.locator(BG_BUTTON).click();
      await page.getByRole("button", { name: "#BBDEFB", exact: true }).click();
      await page.keyboard.press("Escape");

      await expect(page.locator(`${EDITOR} em`)).toHaveText("Friday");
      await expect(page.locator(BG_RUN)).toHaveText("Friday");
      await expect(page.locator(BG_RUN)).toHaveAttribute(
        "style",
        /background-color: (#BBDEFB|rgb\(187, 222, 251\))/i
      );
    });
  });

  test("a stored background color shows in the canvas and is saved back", async ({ page }) => {
    await openWithFormatting(page, mockTemplateDataSamples.emptyTemplate);
    const saves = captureSaves(page);

    // Content as Elemental → Tiptap produces it for the issue's repro: the
    // background color rides on the textStyle mark. (The conversion itself is unit
    // tested in backgroundColor.roundtrip.test.ts.)
    await page.evaluate(() => {
      const editor = (window as any).__COURIER_CREATE_TEST__?.currentEditor;
      editor.commands.setContent({
        type: "doc",
        content: [
          {
            type: "paragraph",
            content: [
              { type: "text", text: "Due " },
              {
                type: "text",
                text: "1 December",
                marks: [{ type: "textStyle", attrs: { backgroundColor: "#FFF59D" } }],
              },
            ],
          },
        ],
      });
    });

    await expect(page.locator(BG_RUN)).toHaveText("1 December");
    await expect(page.locator(BG_RUN)).toHaveAttribute(
      "style",
      /background-color: (#FFF59D|rgb\(255, 245, 157\))/i
    );

    // Any edit triggers autosave, which writes the run back with its background_color.
    await page.locator(`${EDITOR} p`).first().click();
    await page.keyboard.press("End");
    await page.keyboard.type(".");
    await expect
      .poll(() => saves.some((body) => /\\?"background_color\\?":\s*\\?"#FFF59D\\?"/i.test(body)), {
        timeout: 15000,
      })
      .toBe(true);
  });

  test("is offered without emailFormattingEnabled", async ({ page }) => {
    await setupMockedTest(page, mockTemplateDataSamples.emptyTemplate);
    await page.waitForSelector(EDITOR, { timeout: 15000 });
    await selectTypedText(page, "Background color here");

    await expect(page.locator(`${TOOLBAR} button[aria-label="Text color"]`)).toBeVisible();
    await expect(page.locator(BG_BUTTON)).toBeVisible();
  });
});
