import { test, expect, type Page } from "@playwright/test";
import { setupMockedTest, mockTemplateDataSamples } from "./template-test-utils";

/**
 * E2E tests for Tab between the host page and the email canvas.
 *
 * The test page has a host field before the editor and one after it, and loads
 * with focus on the page body. Tab must follow the page's own order until the
 * canvas is reached, and Escape must let it out again.
 */

const CANVAS = '[data-testid="email-editor"] .tiptap.ProseMirror';
const TEMPLATE_ID = "ZB0TXK16W55V1TRQHQCXJTADQTMW"; // The one the test page asks for.

const text = (content: string) => ({ type: "text", content, align: "left" });
const image = { type: "image", src: "https://example.com/a.png", align: "center", width: "100px" };

/** Opens the page with these email blocks, or the blank starter email without any. */
async function openHostPage(page: Page, blocks?: object[]) {
  const template = JSON.parse(JSON.stringify(mockTemplateDataSamples.fullTemplate));
  const { notification } = template.data.tenant;
  notification.notificationId = TEMPLATE_ID;
  if (blocks) {
    notification.data.content.elements = [
      {
        type: "channel",
        channel: "email",
        elements: [{ type: "meta", title: "Subject" }, ...blocks],
      },
    ];
  } else {
    notification.data = null;
  }
  await setupMockedTest(page, template, { skipNavigation: true });
  // Answer saves in full, so no error toast joins the Tab order.
  await page.route("**/client/q", async (route) => {
    if (!route.request().postData()?.includes("SaveNotification")) return route.fallback();
    await route.fulfill({
      contentType: "application/json",
      headers: { "Access-Control-Allow-Origin": "*" },
      body: JSON.stringify({
        data: { tenant: { notification: { save: { success: true, version: "v2" } } } },
      }),
    });
  });
  await page.goto("/autofocus-test?autofocus=false&hostfocus=false", {
    waitUntil: "domcontentloaded",
  });
  await expect(page.locator(CANVAS)).toBeVisible();
  // Let the template load and the editor's post-load timers run.
  await page.waitForTimeout(1500);
}

const before = (page: Page) => page.getByTestId("host-recipient");
const after = (page: Page) => page.getByTestId("host-notes");

/** A key press at typing speed: the editor moves focus on the next frame. */
async function press(page: Page, key: string) {
  await page.keyboard.press(key);
  await page.waitForTimeout(50);
}

/** Presses `key` until the field has focus, up to a generous number of controls. */
async function pressUntilFocused(page: Page, key: string, testId: string) {
  for (let i = 0; i < 25; i++) {
    await press(page, key);
    const focused = await page.evaluate(
      () => (document.activeElement as HTMLElement | null)?.dataset.testid
    );
    if (focused === testId) return;
  }
}

test.describe("Tab between the host page and the email canvas", () => {
  test("the first Tab goes to the host's first field, without scrolling", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 500 });
    await openHostPage(
      page,
      Array.from({ length: 20 }, (_, i) => text(`Paragraph ${i}`))
    );
    await expect(page.locator("body")).toBeFocused();

    await press(page, "Tab");

    await expect(before(page)).toBeFocused();
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    await expect(page.locator("[data-sidebar-form]")).toHaveCount(0);
  });

  const emails: [string, object[] | undefined][] = [
    ["text and an image", [text("First"), image, text("Last")]],
    ["one text block", [text("Only")]],
    ["one image", [image]],
    ["the blank starter email", undefined],
  ];
  for (const [name, blocks] of emails) {
    test(`Escape lets Tab and Shift+Tab leave the canvas: ${name}`, async ({ page }) => {
      await openHostPage(page, blocks);
      const firstBlock = page.locator(`${CANVAS} > *`).first();

      await firstBlock.click();
      await press(page, "Tab");
      await press(page, "Tab");
      await press(page, "Escape");
      await pressUntilFocused(page, "Tab", "host-notes");
      await expect(after(page)).toBeFocused();

      await firstBlock.click();
      await press(page, "Escape");
      await pressUntilFocused(page, "Shift+Tab", "host-recipient");
      await expect(before(page)).toBeFocused();
    });
  }

  test("Tab moves between blocks again once the canvas is back in use", async ({ page }) => {
    await openHostPage(page, [text("First"), text("Second"), text("Third")]);
    const blocks = page.locator(`${CANVAS} > *`);

    await blocks.first().click();
    await press(page, "Escape");
    await blocks.first().click();
    await press(page, "Tab");
    await page.keyboard.type("!");

    await expect(page.locator(CANVAS)).toContainText("Second!");
  });
});
