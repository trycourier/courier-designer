import { test, expect, type Page } from "@playwright/test";
import { setupMockedTest, mockTemplateDataSamples } from "./template-test-utils";

/**
 * Keyboard access to the email editor's text toolbar (WAI-ARIA toolbar pattern).
 *
 * Alt+F10 moves from the editor to the toolbar; arrows move between controls;
 * commands run without pulling focus back to the editor; the colour picker
 * can be used from the keyboard; Escape returns to the editor with the
 * selection intact.
 */

const EDITOR = '[data-testid="email-editor"] .tiptap.ProseMirror';
const TOOLBAR = '[role="toolbar"][aria-label="Text formatting"]';

const activeLabel = (page: Page) =>
  page.evaluate(() => document.activeElement?.getAttribute("aria-label") ?? null);

async function selectTypedText(page: Page, text: string) {
  const paragraph = page.locator(`${EDITOR} p`).first();
  await paragraph.click();
  await page.keyboard.type(text);
  await page.keyboard.press("Shift+Home");
  await expect(page.locator(TOOLBAR)).toBeVisible();
}

test.describe("Text toolbar keyboard access", () => {
  test.beforeEach(async ({ page }) => {
    await setupMockedTest(page, mockTemplateDataSamples.emptyTemplate);
    await page.waitForSelector(EDITOR, { timeout: 15000 });
  });

  test("is a named toolbar with one tab stop and named controls", async ({ page }) => {
    await selectTypedText(page, "Name check");
    const toolbar = page.locator(TOOLBAR);
    await expect(toolbar).toHaveAttribute("aria-orientation", "horizontal");

    const controls = toolbar.locator("button");
    const count = await controls.count();
    expect(count).toBeGreaterThan(3);
    let tabStops = 0;
    for (let i = 0; i < count; i++) {
      const control = controls.nth(i);
      const name = (await control.getAttribute("aria-label")) ?? (await control.textContent());
      expect(name?.trim()).toBeTruthy();
      if ((await control.getAttribute("tabindex")) === "0") tabStops += 1;
    }
    expect(tabStops).toBe(1);
  });

  test("Alt+F10, arrows and Enter format without leaving the toolbar", async ({ page }) => {
    await selectTypedText(page, "Keyboard format test");

    await page.keyboard.press("Alt+F10");
    const first = await activeLabel(page);
    expect(
      await page.evaluate(
        (s) => document.querySelector(s)!.contains(document.activeElement),
        TOOLBAR
      )
    ).toBe(true);

    // Move to Italic and apply it.
    for (let i = 0; i < 10 && (await activeLabel(page)) !== "Italic"; i++) {
      await page.keyboard.press("ArrowRight");
    }
    expect(await activeLabel(page)).toBe("Italic");
    await page.keyboard.press("Enter");

    await expect(page.locator(`${EDITOR} em`)).toHaveText("Keyboard format test");
    // Focus stayed on the button, which now reports its state.
    expect(await activeLabel(page)).toBe("Italic");
    await expect(page.locator(`${TOOLBAR} button[aria-label="Italic"]`)).toHaveAttribute(
      "aria-pressed",
      "true"
    );

    // Home goes back to the first control.
    await page.keyboard.press("Home");
    expect(await activeLabel(page)).toBe(first);

    // Escape returns to the editor with the selection intact (Tiptap focuses on
    // the next animation frame).
    await page.keyboard.press("Escape");
    await expect
      .poll(() =>
        page.evaluate((s) => document.querySelector(s)!.contains(document.activeElement), EDITOR)
      )
      .toBe(true);
    expect(await page.evaluate(() => window.getSelection()?.toString())).toBe(
      "Keyboard format test"
    );
  });

  test("Alt+F10 shows a hidden toolbar and moves focus to it", async ({ page }) => {
    const focusIn = (selector: string) =>
      page.evaluate(
        (s) => document.querySelector(s)?.contains(document.activeElement) ?? false,
        selector
      );
    // Tiptap moves focus on the next animation frame, so wait for it each time.
    const leaveEditor = async () => {
      await page.keyboard.press("Escape");
      await expect.poll(() => focusIn(EDITOR)).toBe(false);
      await expect(page.locator(TOOLBAR)).toBeHidden();
    };
    await page.locator(`${EDITOR} p`).first().click();
    await page.keyboard.type("Hidden toolbar");
    await expect(page.locator(TOOLBAR)).toBeVisible();

    // After Escape, which leaves the editor.
    await leaveEditor();
    await page.keyboard.press("Alt+F10");
    await expect.poll(() => focusIn(TOOLBAR)).toBe(true);

    // Back in the text, typing goes on where it stopped.
    await page.keyboard.press("Escape");
    await expect.poll(() => focusIn(EDITOR)).toBe(true);
    await page.keyboard.type("!");
    await expect(page.locator(`${EDITOR} p`).first()).toHaveText("Hidden toolbar!");

    // With focus in the text but no block selected, as when Tab brings the user in.
    await leaveEditor();
    await page.locator(EDITOR).focus();
    await page.keyboard.press("Alt+F10");
    await expect.poll(() => focusIn(TOOLBAR)).toBe(true);
  });

  test("Alt+F10 works after Escape when a toolbar button was clicked with the mouse", async ({
    page,
  }) => {
    await selectTypedText(page, "Mouse then keys");
    await page.locator(TOOLBAR).getByLabel("Bold", { exact: true }).click();
    await page.keyboard.press("Escape");
    await expect(page.locator(TOOLBAR)).toBeHidden();
    await page.keyboard.press("Alt+F10");
    await expect
      .poll(() =>
        page.evaluate(
          (s) => document.querySelector(s)?.contains(document.activeElement) ?? false,
          TOOLBAR
        )
      )
      .toBe(true);
  });

  test("Alt+F10 in a sidebar field leaves the block's form alone", async ({ page }) => {
    // This page passes no variables, so the field has no toolbar to show.
    await setupMockedTest(page, mockTemplateDataSamples.fullTemplate, { skipNavigation: true });
    await page.goto("/autofocus-test", { waitUntil: "domcontentloaded" });
    await page.locator(`${EDITOR} p`).first().click();
    await page.evaluate(() => {
      const { currentEditor } = (
        window as unknown as {
          __COURIER_CREATE_TEST__: {
            currentEditor: { commands: { setButton: (attrs: { label: string }) => void } };
          };
        }
      ).__COURIER_CREATE_TEST__;
      currentEditor.commands.setButton({ label: "Sign in" });
    });
    await page.locator(`${EDITOR} [data-node-type="button"]`).first().click();
    const form = page.locator("[data-sidebar-form]");
    const label = form
      .locator(".variable-editor-container .tiptap[contenteditable='true']")
      .first();
    await label.click();
    await page.keyboard.press("End");
    await page.keyboard.press("Alt+F10");
    // Longer than the shortcut waits for a toolbar to show.
    await page.waitForTimeout(1200);
    await expect(label).toBeFocused();
    await page.keyboard.type(" now");
    await expect(label).toContainText("now");
    await expect(page.locator(TOOLBAR)).toBeHidden();
  });

  test("a colour picked with the keyboard keeps the selection and returns to the toolbar", async ({
    page,
  }) => {
    await selectTypedText(page, "Colour me");
    await page.keyboard.press("Alt+F10");
    for (let i = 0; i < 12 && (await activeLabel(page)) !== "Text color"; i++) {
      await page.keyboard.press("ArrowRight");
    }
    expect(await activeLabel(page)).toBe("Text color");

    // Opening from the keyboard moves focus into the picker.
    await page.keyboard.press("Enter");
    await expect.poll(() => activeLabel(page)).toBe("Hex color");

    // Tab to the first swatch and pick it.
    await page.keyboard.press("Tab");
    const swatch = await activeLabel(page);
    expect(swatch).toMatch(/^#[0-9a-f]{6}$/i);
    await page.keyboard.press("Enter");

    // The colour is on the text, the picker closed, focus is back on its button.
    await expect(page.locator(`${EDITOR} span[style*="color"]`)).toHaveText("Colour me");
    await expect(page.locator('[aria-label="Hex color"]')).toHaveCount(0);
    await expect.poll(() => activeLabel(page)).toBe("Text color");
    await expect(page.locator(TOOLBAR)).toBeVisible();

    await page.keyboard.press("Escape");
    expect(await page.evaluate(() => window.getSelection()?.toString())).toBe("Colour me");
  });

  test("Tab from a toolbar control does not jump to the next block", async ({ page }) => {
    await selectTypedText(page, "Stay put");
    await page.keyboard.press("Alt+F10");
    await page.keyboard.press("Tab");
    // The canvas's own Tab handler (block to block) must leave toolbar keys alone:
    // it would have moved focus back into the editor and selected another block.
    const inEditor = await page.evaluate(
      (s) => document.querySelector(s)!.contains(document.activeElement),
      EDITOR
    );
    expect(inEditor).toBe(false);
  });

  test("a focused control shows a focus ring for the keyboard, not for a click", async ({
    page,
  }) => {
    await selectTypedText(page, "Ring check");
    const ringOf = () =>
      page.evaluate(() => getComputedStyle(document.activeElement as Element).boxShadow);

    await page.keyboard.press("Alt+F10");
    for (let i = 0; i < 10 && (await activeLabel(page)) !== "Italic"; i++) {
      await page.keyboard.press("ArrowRight");
    }
    expect(await ringOf()).not.toBe("none");

    // A mouse press on a toolbar button keeps focus in the editor, so no
    // control shows a ring.
    await page.locator(`${EDITOR} p`).first().click();
    await page.keyboard.press("Shift+Home");
    await page.locator(`${TOOLBAR} button[aria-label="Italic"]`).click();
    const ringed = await page.evaluate(
      (s) =>
        Array.from(document.querySelectorAll(`${s} button`)).filter(
          (el) => el.matches(":focus-visible") && getComputedStyle(el).boxShadow !== "none"
        ).length,
      TOOLBAR
    );
    expect(ringed).toBe(0);
  });

  test("a link added from the keyboard leaves focus in the editor, after the link", async ({
    page,
  }) => {
    await selectTypedText(page, "Link me");
    await page.keyboard.press("Alt+F10");
    for (let i = 0; i < 12 && (await activeLabel(page)) !== "Link"; i++) {
      await page.keyboard.press("ArrowRight");
    }
    expect(await activeLabel(page)).toBe("Link");
    await page.keyboard.press("Enter");

    const linkInput = page.getByRole("textbox", { name: "Link URL" });
    await expect(linkInput).toBeFocused();
    await page.keyboard.type("https://example.com");
    await page.keyboard.press("Enter");

    await expect(page.locator(`${EDITOR} a[href="https://example.com"]`)).toHaveText("Link me");
    // Straight away, not a frame later: focus never rests on the body.
    expect(
      await page.evaluate(
        (s) => document.querySelector(s)!.contains(document.activeElement),
        EDITOR
      )
    ).toBe(true);
    // Typing goes on after the link.
    await page.keyboard.type("!");
    await expect(page.locator(EDITOR)).toContainText("Link me!");
  });

  test.describe("pointer users keep today's behaviour", () => {
    test.beforeEach(async ({ page }) => {
      await setupMockedTest(page, mockTemplateDataSamples.emptyTemplate, { skipNavigation: true });
      await page.goto("/test-app?emailFormatting=1", { waitUntil: "domcontentloaded" });
      await page.waitForSelector(EDITOR, { timeout: 15000 });
      await page.waitForTimeout(1000);
    });

    test("a size typed after clicking the size button returns focus to the editor", async ({
      page,
    }) => {
      await selectTypedText(page, "Size me");
      await page.locator('[data-testid="text-menu-font-size"]').click();
      const sizeInput = page.getByRole("spinbutton", { name: "Text size" });
      await expect(sizeInput).toBeFocused();
      await sizeInput.fill("24");
      await page.keyboard.press("Enter");

      await expect(page.locator(`${EDITOR} span[style*="font-size: 24px"]`)).toHaveText("Size me");
      await expect
        .poll(() =>
          page.evaluate((s) => document.querySelector(s)!.contains(document.activeElement), EDITOR)
        )
        .toBe(true);
    });

    test("closing the size popover with focus inside does not stop the subject syncing", async ({
      page,
    }) => {
      await selectTypedText(page, "Then the subject");
      await page.locator('[data-testid="text-menu-font-size"]').click();
      await expect(page.getByRole("spinbutton", { name: "Text size" })).toBeFocused();
      // A toolbar click closes the popover while its input still has focus.
      await page.locator(`${TOOLBAR} button[aria-label="Italic"]`).click();
      await expect(page.getByRole("spinbutton", { name: "Text size" })).toHaveCount(0);

      const subject = page.locator(".variable-input-placeholder").first();
      await subject.click();
      await page.keyboard.type("Synced subject");
      await expect
        .poll(
          () =>
            page.evaluate(() =>
              JSON.stringify(
                (
                  window as unknown as {
                    __COURIER_CREATE_TEST__?: { templateEditorContent?: unknown };
                  }
                ).__COURIER_CREATE_TEST__?.templateEditorContent ?? null
              )
            ),
          { timeout: 10000 }
        )
        .toContain("Synced subject");
    });

    test("a swatch clicked with the mouse applies the colour and leaves the picker open", async ({
      page,
    }) => {
      await selectTypedText(page, "Mouse colour");
      await page.locator(`${TOOLBAR} button[aria-label="Text color"]`).click();
      const hex = page.getByRole("textbox", { name: "Hex color" });
      await expect(hex).toBeVisible();
      await page.getByRole("button", { name: "#ef4444" }).click();

      await expect(page.locator(`${EDITOR} span[style*="color"]`)).toHaveText("Mouse colour");
      // Another colour can be tried without opening the picker again.
      await page.getByRole("button", { name: "#3b82f6" }).click();
      await expect(
        page.locator(`${EDITOR} span[style*="rgb(59, 130, 246)"], ${EDITOR} span[style*="#3b82f6"]`)
      ).toHaveText("Mouse colour");
      await expect(hex).toBeVisible();
      expect(await page.evaluate(() => window.getSelection()?.toString().trim())).toBe(
        "Mouse colour"
      );

      // A click back in the text closes it.
      await page.locator(`${EDITOR} p`).first().click();
      await expect(hex).toHaveCount(0);
    });
  });
});
