import { test, expect, type Page } from "@playwright/test";
import { setupMockedTest, mockTemplateDataSamples } from "./template-test-utils";

/**
 * E2E tests for the `autofocus` prop on TemplateEditor.
 *
 * The test page puts a host input above the editor that focuses itself on
 * load. By default the editor still takes focus when it mounts; with
 * `autofocus={false}` the host keeps it.
 */

const EMAIL_EDITOR = '[data-testid="email-editor"] .tiptap.ProseMirror';
const HOST_INPUT = '[data-testid="host-recipient"]';

async function openAutofocusPage(page: Page, query: string) {
  await setupMockedTest(page, mockTemplateDataSamples.fullTemplate, { skipNavigation: true });
  await page.goto(`/autofocus-test${query}`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector(EMAIL_EDITOR, { timeout: 15000 });
  // Let the template load and the editor's post-load timers run.
  await page.waitForTimeout(1500);
}

const focusIsInEditor = (page: Page) =>
  page.evaluate(
    (selector) => Boolean(document.querySelector(selector)?.contains(document.activeElement)),
    EMAIL_EDITOR
  );

test.describe("TemplateEditor autofocus", () => {
  test("the email editor takes focus on mount by default", async ({ page }) => {
    await openAutofocusPage(page, "");
    expect(await focusIsInEditor(page)).toBe(true);
  });

  test("with autofocus={false} the host field keeps focus", async ({ page }) => {
    await openAutofocusPage(page, "?autofocus=false");
    await expect(page.locator(HOST_INPUT)).toBeFocused();
    expect(await focusIsInEditor(page)).toBe(false);

    // Typing goes to the host field, not into the email.
    await page.keyboard.type("sarah@example.com");
    await expect(page.locator(HOST_INPUT)).toHaveValue("sarah@example.com");
  });

  test("with autofocus={false} the editor still works once clicked", async ({ page }) => {
    await openAutofocusPage(page, "?autofocus=false");
    const paragraph = page.locator(`${EMAIL_EDITOR} p`).first();
    await paragraph.click();
    expect(await focusIsInEditor(page)).toBe(true);
    await page.keyboard.type("Typed after click");
    await expect(page.locator(EMAIL_EDITOR)).toContainText("Typed after click");
  });

  test("with autofocus={false} a block clicked straight after load stays selected", async ({
    page,
  }) => {
    // Stretch 100 ms timers so a real click always lands before they fire.
    await page.addInitScript(() => {
      const original = window.setTimeout.bind(window);
      window.setTimeout = ((handler: TimerHandler, delay?: number, ...args: unknown[]) =>
        original(handler, delay === 100 ? 3000 : delay, ...args)) as typeof window.setTimeout;
    });
    await setupMockedTest(page, mockTemplateDataSamples.fullTemplate, { skipNavigation: true });
    await page.goto("/autofocus-test?autofocus=false", { waitUntil: "domcontentloaded" });
    await page.locator(`${EMAIL_EDITOR} p`).first().click();

    const sidebarForm = page.locator("[data-sidebar-form]");
    await expect(sidebarForm).toBeVisible();
    await page.waitForTimeout(4000);
    await expect(sidebarForm).toBeVisible();
  });
});
