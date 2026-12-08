import { expect, test, type Page } from "@playwright/test";

const host = process.env.CONSUMER_HOST ?? "";
const SEED_TEXT = "Consumer seed text";
const EMAIL_EDITOR = '[data-testid="email-editor"] .tiptap.ProseMirror[contenteditable="true"]';
const SMS_EDITOR = '.courier-sms-editor .tiptap.ProseMirror[contenteditable="true"]';

type Captured = { op: string; variables: unknown };

// Stands in for the Courier GraphQL API (the hosts point apiUrl at /mock-courier).
async function mockCourierApi(page: Page) {
  const calls: Captured[] = [];
  await page.route("**/mock-courier/**", async (route) => {
    const body = JSON.parse(route.request().postData() || "{}");
    const op = /(?:query|mutation)\s+(\w+)/.exec(body.query ?? "")?.[1] ?? "unknown";
    calls.push({ op, variables: body.variables });
    if (op === "GetTenant") {
      await route.fulfill({
        json: {
          data: {
            tenant: {
              tenantId: "consumer-tenant",
              name: "Consumer tenant",
              notification: null,
              brand: { brandId: "consumer-brand", name: "Brand", settings: { colors: { primary: "#123456" } } },
            },
          },
        },
      });
      return;
    }
    if (op === "GetFontCatalog") {
      await route.fulfill({ json: { data: { fontCatalog: [] } } });
      return;
    }
    await route.fulfill({ json: { data: {} } });
  });
  return calls;
}

// Every test fails on a console error or uncaught exception from the page.
function collectErrors(page: Page) {
  const errors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(`console.error: ${msg.text()}`);
  });
  page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));
  return errors;
}

const lastChange = (page: Page) =>
  page.evaluate(() => JSON.stringify((window as any).__designerChanges?.at(-1) ?? null));

async function openTemplateEditor(page: Page) {
  await page.goto("/");
  const editor = page.locator(EMAIL_EDITOR);
  await expect(editor).toBeVisible();
  await expect(editor).toContainText(SEED_TEXT);
  return editor;
}

test.describe(`${host}: TemplateEditor`, () => {
  let errors: string[];
  test.beforeEach(async ({ page }) => {
    errors = collectErrors(page);
    await mockCourierApi(page);
  });
  test.afterEach(() => {
    expect(errors, "console errors / uncaught exceptions").toEqual([]);
  });

  test("renders, and typed text reaches onChange as Elemental", async ({ page }) => {
    const editor = await openTemplateEditor(page);
    await editor.getByText(SEED_TEXT).click();
    await page.keyboard.press("End");
    await page.keyboard.type(" typed by consumer");

    await expect
      .poll(() => lastChange(page))
      .toContain(`${SEED_TEXT} typed by consumer`);
    const value = JSON.parse(await lastChange(page));
    expect(value.version).toBe("2022-01-01");
    const email = value.elements.find((el: any) => el.type === "channel" && el.channel === "email");
    const text = email.elements.find((el: any) => el.type === "text");
    expect(JSON.stringify(text)).toContain(`${SEED_TEXT} typed by consumer`);
  });

  test("adds a block by dragging it from the sidebar", async ({ page }) => {
    const editor = await openTemplateEditor(page);
    const divider = page.getByText("Divider", { exact: true });
    await expect(divider).toBeVisible();
    await divider.dragTo(editor.getByText(SEED_TEXT));

    await expect.poll(() => lastChange(page)).toContain('"type":"divider"');
  });

  test("switches channel from email to sms", async ({ page }) => {
    await openTemplateEditor(page);
    await page.getByRole("button", { name: "+ Add channel" }).click();
    await page.getByRole("menuitem", { name: "SMS" }).click();

    const sms = page.locator(SMS_EDITOR);
    await expect(sms).toBeVisible();
    await sms.click();
    await page.keyboard.type("sms from consumer");
    await expect.poll(() => lastChange(page)).toContain("sms from consumer");
    const value = JSON.parse(await lastChange(page));
    expect(value.elements.some((el: any) => el.type === "channel" && el.channel === "sms")).toBe(true);
  });

  test("theme prop switches the editor to the dark theme", async ({ page }) => {
    await openTemplateEditor(page);
    // The block sidebar paints `--background`; the primary button paints the
    // foreground, which is the same colour as the dark background, so don't scan everything.
    const sidebar = page.locator(".courier-editor-sidebar").first();
    const DARK_BG = "rgb(24, 24, 27)"; // darkTheme.background #18181b

    await expect(sidebar).toHaveCSS("background-color", "rgb(255, 255, 255)");
    await page.getByTestId("toggle-theme").click();
    await expect(page.locator(".theme-container").first()).toHaveCSS("--background", "#18181b");
    await expect(sidebar).toHaveCSS("background-color", DARK_BG);
  });

  test("designer CSS does not override the host's own styles", async ({ page }) => {
    // Remove once fixed: styles.css ships an unlayered Tailwind v3 preflight, which beats
    // a Tailwind v4 host's @layer utilities (text-2xl, mt-4, bg-*, ... all reset).
    test.fail(host.startsWith("next-"), "known issue: designer preflight overrides Tailwind v4 host utilities");
    await openTemplateEditor(page);
    const probes = await page.evaluate(() => {
      const css = (id: string) => getComputedStyle(document.querySelector(`[data-testid="${id}"]`)!);
      return {
        headingSize: css("probe-heading").fontSize,
        headingWeight: css("probe-heading").fontWeight,
        paragraphMarginTop: css("probe-paragraph").marginTop,
        listStyle: css("probe-list").listStyleType,
        linkDecoration: css("probe-link").textDecorationLine,
        buttonHasBackground: css("toggle-theme").backgroundColor !== "rgba(0, 0, 0, 0)",
      };
    });
    // Values the host's own Tailwind classes produce without the designer CSS.
    expect(probes).toEqual({
      headingSize: "24px",
      headingWeight: "700",
      paragraphMarginTop: "16px",
      listStyle: "disc",
      linkDecoration: "underline",
      buttonHasBackground: true,
    });
  });
});

test.describe(`${host}: BrandEditor`, () => {
  test("renders and an edit is saved through the provider", async ({ page }) => {
    const errors = collectErrors(page);
    const calls = await mockCourierApi(page);
    await page.goto("/brand");

    const facebook = page.getByPlaceholder("facebook.com/username");
    await expect(facebook).toBeVisible();
    // Loaded brand is on screen; autosave arms 500ms later (BrandEditor isResponseSetRef).
    await expect
      .poll(() => page.locator("input").evaluateAll((els) => els.map((el) => (el as HTMLInputElement).value)))
      .toContain("#123456");
    await page.waitForTimeout(1_000);
    await facebook.fill("facebook.com/consumer");

    await expect
      .poll(() => JSON.stringify(calls.filter((c) => c.op === "SaveTenantBrand").at(-1) ?? null))
      .toContain("facebook.com/consumer");
    expect(errors, "console errors / uncaught exceptions").toEqual([]);
  });
});

test.describe(`${host}: known issues`, () => {
  // Remove test.fail once fixed: inline onChange + any host re-render loops forever.
  test("[expected to fail] inline onChange does not re-fire without edits", async ({ page }) => {
    test.fail(true, "known issue: inline onChange callback re-fires in a loop");
    await mockCourierApi(page);
    await page.goto("/inline-onchange");
    await expect(page.locator(EMAIL_EDITOR)).toBeVisible();
    await page.waitForTimeout(2_000);
    const count = Number(await page.getByTestId("change-count").textContent());
    expect(count).toBeLessThan(20);
  });
});
