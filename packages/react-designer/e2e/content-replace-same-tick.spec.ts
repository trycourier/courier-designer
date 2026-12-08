import { test, expect, setupComponentTest, getMainEditor } from "./test-utils";

test.describe("Replacing content twice in one tick", () => {
  test("keeps the editor mounted when nested paragraphs are replaced before they re-render", async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));

    await setupComponentTest(page);
    const editor = getMainEditor(page);

    // The second call lands before React has re-rendered the paragraphs from the
    // first, so their node views read positions that no longer fit the document.
    await page.evaluate(() => {
      const ed = (window as any).__COURIER_CREATE_TEST__.currentEditor;
      const quoted = (count: number) => ({
        type: "blockquote",
        content: Array.from({ length: count }, () => ({
          type: "paragraph",
          content: [{ type: "text", text: "quoted" }],
        })),
      });
      ed.commands.setContent({ type: "doc", content: [quoted(1), quoted(2)] });
      ed.commands.setContent({
        type: "doc",
        content: [
          { type: "heading", attrs: { level: 1 }, content: [{ type: "text", text: "Replaced" }] },
        ],
      });
    });

    await expect(editor).toBeVisible();
    await expect(editor).toContainText("Replaced");
    await expect(editor).not.toContainText("quoted");
    expect(pageErrors).toEqual([]);
  });
});
