import { test, expect, type Page } from "@playwright/test";
import { setupMockedTest, mockTemplateDataSamples } from "./template-test-utils";

/**
 * Accessible names and keyboard access for a block's actions (remove
 * formatting, duplicate, delete) in the email editor.
 *
 * - Every action button, and the drag handle, has an accessible name.
 * - An image or divider is selected as a whole, by click or Tab: Backspace
 *   removes it and undo brings it back.
 * - Tab from such a block moves into its actions panel; Tab past the last
 *   button goes on to the next block; Escape goes back to the block.
 * - From a text block, the text toolbar (Alt+F10) ends with the same actions.
 *   A keyboard press returns focus to the editor.
 */

const EDITOR = '[data-testid="email-editor"] .tiptap.ProseMirror';
const TOOLBAR = '[role="toolbar"][aria-label="Text formatting"]';
const IMAGE_SRC =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='200' height='80'%3E%3Crect fill='%23336699' width='200' height='80'/%3E%3C/svg%3E";

/** Replace the email editor's content with: text, image, divider, text. */
async function seedBlocks(page: Page) {
  await page.evaluate((src) => {
    const editor = (window as any).__COURIER_CREATE_TEST__?.currentEditor;
    if (!editor) throw new Error("Editor not available");
    const id = (name: string) => `node-block-actions-${name}`;
    // Out of the undo history, so a test's undo stops at this content.
    const doc = editor.schema.nodeFromJSON({
      type: "doc",
      content: [
        {
          type: "paragraph",
          attrs: { id: id("first") },
          content: [{ type: "text", text: "First paragraph" }],
        },
        {
          type: "imageBlock",
          attrs: { id: id("image"), sourcePath: src, alt: "Blue box", width: 50 },
        },
        { type: "divider", attrs: { id: id("divider") } },
        {
          type: "paragraph",
          attrs: { id: id("last") },
          content: [{ type: "text", text: "Last paragraph" }],
        },
      ],
    });
    editor.view.dispatch(
      editor.state.tr
        .replaceWith(0, editor.state.doc.content.size, doc.content)
        .setMeta("addToHistory", false)
    );
    editor.commands.blur();
  }, IMAGE_SRC);
  // Deselect, so no text toolbar is left over the first block.
  await page.keyboard.press("Escape");
}

/** The top-level block types in the editor, in order. */
const blockTypes = (page: Page) =>
  page.evaluate(() => {
    const editor = (window as any).__COURIER_CREATE_TEST__?.currentEditor;
    const types: string[] = [];
    editor.state.doc.forEach((node: any) => types.push(node.type.name));
    return types;
  });

const selection = (page: Page) =>
  page.evaluate(() => {
    const editor = (window as any).__COURIER_CREATE_TEST__?.currentEditor;
    const { selection } = editor.state;
    return {
      node: selection.node?.type.name ?? null,
      parent: selection.$head.parent.type.name,
      text: selection.$head.parent.textContent as string,
      focused: editor.view.hasFocus() as boolean,
    };
  });

const active = (page: Page) =>
  page.evaluate(() => ({
    label: document.activeElement?.getAttribute("aria-label") ?? null,
    inEditor: !!document.activeElement?.closest(".ProseMirror"),
    isBody: document.activeElement === document.body,
  }));

const imageBlock = (page: Page) =>
  page.locator(`${EDITOR} [data-node-view-wrapper]`).filter({
    has: page.locator('img[alt="Blue box"]'),
  });

test.describe("Block actions: names and keyboard access", () => {
  test.beforeEach(async ({ page }) => {
    await setupMockedTest(page, mockTemplateDataSamples.emptyTemplate);
    await page.waitForSelector(EDITOR, { timeout: 15000 });
    await page.waitForTimeout(500);
    await seedBlocks(page);
    await expect(page.locator(`${EDITOR} img[alt="Blue box"]`)).toBeVisible();
    await expect
      .poll(() => blockTypes(page))
      .toEqual(["paragraph", "imageBlock", "divider", "paragraph"]);
  });

  test("panel buttons and drag handle have accessible names", async ({ page }) => {
    await page.locator(`${EDITOR} img[alt="Blue box"]`).click();
    const block = imageBlock(page);

    // The names a screen reader announces (and getByRole finds).
    await expect(block.getByRole("button", { name: "Duplicate block" })).toBeVisible();
    await expect(block.getByRole("button", { name: "Delete block" })).toBeVisible();
    await expect(block.getByRole("group", { name: "Block actions" })).toBeVisible();
    await expect(block.locator("[data-drag-handle]")).toHaveAttribute("aria-label", "Move block");
    await expect(page.getByRole("button", { name: "Move block" }).first()).toBeAttached();

    // A text block's panel also offers Remove formatting.
    await page.locator(`${EDITOR} p`, { hasText: "First paragraph" }).click();
    const textBlock = page.locator(`${EDITOR} [data-node-view-wrapper]`).first();
    await expect(textBlock.getByRole("button", { name: "Remove formatting" })).toBeVisible();

    // No button in any panel is nameless.
    const nameless = await page.evaluate(
      (s) =>
        Array.from(
          document.querySelectorAll(`${s} .courier-actions-panel button, ${s} [data-drag-handle]`)
        ).filter((b) => !b.getAttribute("aria-label")?.trim()).length,
      EDITOR
    );
    expect(nameless).toBe(0);
  });

  test("a clicked image keeps focus in the editor; Backspace removes it, undo restores it", async ({
    page,
  }) => {
    await page.locator(`${EDITOR} img[alt="Blue box"]`).click();
    await expect.poll(() => selection(page)).toMatchObject({ node: "imageBlock", focused: true });
    expect((await active(page)).isBody).toBe(false);

    await page.keyboard.press("Backspace");
    await expect.poll(() => blockTypes(page)).toEqual(["paragraph", "divider", "paragraph"]);

    await page.keyboard.press("ControlOrMeta+z");
    await expect
      .poll(() => blockTypes(page))
      .toEqual(["paragraph", "imageBlock", "divider", "paragraph"]);
  });

  test("a clicked divider is selected as a whole and Delete removes it", async ({ page }) => {
    await page.locator(`${EDITOR} [data-id="node-block-actions-divider"]`).click();
    await expect.poll(() => selection(page)).toMatchObject({ node: "divider", focused: true });
    await page.keyboard.press("Delete");
    await expect.poll(() => blockTypes(page)).toEqual(["paragraph", "imageBlock", "paragraph"]);
  });

  test("Tab moves from a block into its panel, through it and on to the next block", async ({
    page,
  }) => {
    // Tab from the first paragraph's caret selects the image as a whole.
    await page.locator(`${EDITOR} p`, { hasText: "First paragraph" }).click();
    await page.keyboard.press("Tab");
    await expect.poll(() => selection(page)).toMatchObject({ node: "imageBlock", focused: true });

    // Tab into the image's panel and through its buttons.
    await page.keyboard.press("Tab");
    expect((await active(page)).label).toBe("Duplicate block");
    await page.keyboard.press("Tab");
    expect((await active(page)).label).toBe("Delete block");

    // Shift+Tab goes back, Escape returns to the image.
    await page.keyboard.press("Shift+Tab");
    expect((await active(page)).label).toBe("Duplicate block");
    await page.keyboard.press("Escape");
    await expect.poll(() => selection(page)).toMatchObject({ node: "imageBlock", focused: true });

    // Tab past the last button goes on to the next block (the divider).
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    expect((await active(page)).label).toBe("Delete block");
    await page.keyboard.press("Tab");
    await expect.poll(() => selection(page)).toMatchObject({ node: "divider", focused: true });
  });

  test("Delete block pressed from the keyboard removes the block and keeps focus in the editor", async ({
    page,
  }) => {
    await page.locator(`${EDITOR} img[alt="Blue box"]`).click();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    expect((await active(page)).label).toBe("Delete block");
    await page.keyboard.press("Enter");

    await expect.poll(() => blockTypes(page)).toEqual(["paragraph", "divider", "paragraph"]);
    // The block that took its place is selected, with focus in the editor.
    await expect.poll(() => selection(page)).toMatchObject({ node: "divider", focused: true });
    expect((await active(page)).inEditor).toBe(true);

    // So undo works straight away.
    await page.keyboard.press("ControlOrMeta+z");
    await expect
      .poll(() => blockTypes(page))
      .toEqual(["paragraph", "imageBlock", "divider", "paragraph"]);
  });

  test("Duplicate block pressed from the keyboard copies the block and selects the copy", async ({
    page,
  }) => {
    await page.locator(`${EDITOR} img[alt="Blue box"]`).click();
    await page.keyboard.press("Tab");
    expect((await active(page)).label).toBe("Duplicate block");
    await page.keyboard.press("Enter");

    await expect
      .poll(() => blockTypes(page))
      .toEqual(["paragraph", "imageBlock", "imageBlock", "divider", "paragraph"]);
    await expect.poll(() => selection(page)).toMatchObject({ node: "imageBlock", focused: true });
    const selectedIndex = await page.evaluate(() => {
      const editor = (window as any).__COURIER_CREATE_TEST__?.currentEditor;
      return editor.state.doc.resolve(editor.state.selection.from).index(0);
    });
    expect(selectedIndex).toBe(2);
  });

  test("the text toolbar ends with the text block's actions", async ({ page }) => {
    const paragraph = page.locator(`${EDITOR} p`, { hasText: "Last paragraph" });
    await paragraph.click();
    await page.keyboard.press("End");
    await expect(page.locator(TOOLBAR)).toBeVisible();

    const group = page.locator(TOOLBAR).getByRole("group", { name: "Block actions" });
    await expect(group.getByRole("button")).toHaveText(["", "", ""]);
    await expect(group.getByRole("button", { name: "Remove formatting" })).toBeVisible();
    await expect(group.getByRole("button", { name: "Duplicate block" })).toBeVisible();
    await expect(group.getByRole("button", { name: "Delete block" })).toBeVisible();

    // Alt+F10, End reaches Delete block; Escape goes back to the caret.
    await page.keyboard.press("Alt+F10");
    await page.keyboard.press("End");
    expect((await active(page)).label).toBe("Delete block");
    await page.keyboard.press("Escape");
    await expect
      .poll(() => selection(page))
      .toMatchObject({
        parent: "paragraph",
        text: "Last paragraph",
        focused: true,
      });

    // Tab in a text block is unchanged: it moves on to the next block, not
    // into the panel.
    await page.keyboard.press("Tab");
    await expect
      .poll(() => selection(page))
      .toMatchObject({
        parent: "paragraph",
        text: "First paragraph",
      });
  });

  test("Delete block from the toolbar removes the text block and returns focus to the editor", async ({
    page,
  }) => {
    // Tab from the last block wraps round to the first, with the caret in it.
    await page.locator(`${EDITOR} p`, { hasText: "Last paragraph" }).click();
    await page.keyboard.press("Tab");
    await expect(page.locator(TOOLBAR)).toBeVisible();
    await page.keyboard.press("Alt+F10");
    await page.keyboard.press("End");
    expect((await active(page)).label).toBe("Delete block");
    await page.keyboard.press("Enter");

    await expect.poll(() => blockTypes(page)).toEqual(["imageBlock", "divider", "paragraph"]);
    await expect.poll(() => selection(page)).toMatchObject({ node: "imageBlock", focused: true });
    expect((await active(page)).inEditor).toBe(true);

    await page.keyboard.press("ControlOrMeta+z");
    await expect
      .poll(() => blockTypes(page))
      .toEqual(["paragraph", "imageBlock", "divider", "paragraph"]);
  });

  test("Duplicate block from the toolbar copies the text block", async ({ page }) => {
    await page.locator(`${EDITOR} p`, { hasText: "Last paragraph" }).click();
    await page.keyboard.press("End");
    await expect(page.locator(TOOLBAR)).toBeVisible();
    await page.keyboard.press("Alt+F10");
    await page.keyboard.press("End");
    await page.keyboard.press("ArrowLeft");
    expect((await active(page)).label).toBe("Duplicate block");
    await page.keyboard.press("Enter");

    await expect
      .poll(() => blockTypes(page))
      .toEqual(["paragraph", "imageBlock", "divider", "paragraph", "paragraph"]);
    await expect
      .poll(() => selection(page))
      .toMatchObject({
        parent: "paragraph",
        text: "Last paragraph",
        focused: true,
      });
    expect((await active(page)).inEditor).toBe(true);
  });

  test("Remove formatting from the toolbar clears marks and returns focus", async ({ page }) => {
    const paragraph = page.locator(`${EDITOR} p`, { hasText: "Last paragraph" });
    await paragraph.click();
    await page.keyboard.press("End");
    await page.keyboard.press("Shift+Home");
    await page.keyboard.press("ControlOrMeta+b");
    const bold = page.locator(`${EDITOR} p`, { hasText: "Last paragraph" }).locator("strong");
    await expect(bold).not.toHaveCount(0);
    await page.keyboard.press("End");

    await page.keyboard.press("Alt+F10");
    await page.keyboard.press("End");
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("ArrowLeft");
    expect((await active(page)).label).toBe("Remove formatting");
    await page.keyboard.press("Enter");

    await expect(bold).toHaveCount(0);
    await expect
      .poll(() => selection(page))
      .toMatchObject({
        parent: "paragraph",
        text: "Last paragraph",
        focused: true,
      });
  });

  test("Remove formatting on a heading returns focus, after the action's own blur", async ({
    page,
  }) => {
    await page.locator(`${EDITOR} p`, { hasText: "Last paragraph" }).click();
    await page.evaluate(() => {
      const editor = (window as any).__COURIER_CREATE_TEST__?.currentEditor;
      editor.chain().setNode("heading", { level: 1 }).run();
    });
    await page.keyboard.press("End");
    await page.keyboard.press("Shift+Home");
    await page.keyboard.press("ControlOrMeta+b");
    const bold = page.locator(`${EDITOR} h1`, { hasText: "Last paragraph" }).locator("strong");
    await expect(bold).not.toHaveCount(0);
    await page.keyboard.press("End");

    await page.keyboard.press("Alt+F10");
    await page.keyboard.press("End");
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("ArrowLeft");
    expect((await active(page)).label).toBe("Remove formatting");
    await page.keyboard.press("Enter");

    await expect(bold).toHaveCount(0);
    await expect
      .poll(() => selection(page))
      .toMatchObject({ parent: "heading", text: "Last paragraph", focused: true });
    // Focus stays: the heading's deferred blur ran before focus came back.
    await page.waitForTimeout(300);
    expect(await selection(page)).toMatchObject({ parent: "heading", focused: true });
  });

  test("Escape from a custom code block's panel leaves no keys on another block", async ({
    page,
  }) => {
    await page.evaluate(() => {
      const editor = (window as any).__COURIER_CREATE_TEST__?.currentEditor;
      const code = editor.schema.nodes.customCode.create({
        id: "node-block-actions-code",
        code: "<p>Custom code</p>",
      });
      const first = editor.state.doc.child(0);
      editor.view.dispatch(
        editor.state.tr.insert(first.nodeSize, code).setMeta("addToHistory", false)
      );
    });
    // Tab from the first paragraph's caret selects the custom code block.
    await page.locator(`${EDITOR} p`, { hasText: "First paragraph" }).click();
    await page.keyboard.press("End");
    await page.keyboard.press("Tab");
    // The editor blurs for it on the next frame.
    await expect.poll(async () => (await active(page)).isBody).toBe(true);
    await page.keyboard.press("Tab");
    expect((await active(page)).label).toBe("Duplicate block");

    // Escape: the editor's old caret is in the first paragraph, so focus
    // must not go back to the editor, or typing would land there.
    await page.keyboard.press("Escape");
    expect((await active(page)).inEditor).toBe(false);
    await page.keyboard.type("x");
    await expect(page.locator(`${EDITOR} p`, { hasText: "First paragraph" })).toHaveText(
      "First paragraph"
    );
    // Tab goes back into the panel of the block still selected.
    await page.keyboard.press("Tab");
    expect((await active(page)).label).toBe("Duplicate block");
  });
});
