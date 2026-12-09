import { test, expect, setupComponentTest, getMainEditor } from "./test-utils";

test.describe("Editing with every empty paragraph selected", () => {
  test("changing an attribute does not recurse until the stack overflows", async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));

    await setupComponentTest(page);
    const editor = getMainEditor(page);

    const result = await page.evaluate(() => {
      const ed = (window as any).__COURIER_CREATE_TEST__.currentEditor;
      ed.commands.setContent({
        type: "doc",
        content: [{ type: "paragraph" }, { type: "paragraph" }, { type: "paragraph" }],
      });
      // The selection a drag from the first paragraph to the last produces.
      ed.commands.setTextSelection({ from: 1, to: ed.state.doc.content.size - 1 });

      let thrown: string | null = null;
      try {
        ed.commands.setTextAlign("center");
      } catch (error) {
        thrown = String((error as Error).message);
      }

      const ids: unknown[] = [];
      ed.state.doc.descendants((node: any) => {
        if (node.type.name === "paragraph") ids.push(node.attrs.id);
      });
      return { thrown, ids };
    });

    expect(result.thrown).toBeNull();
    expect(pageErrors).toEqual([]);
    expect(result.ids).toHaveLength(3);
    expect(result.ids.every((id) => typeof id === "string" && id.startsWith("node-"))).toBe(true);

    // The editor still takes input afterwards.
    await editor.click({ force: true });
    await page.keyboard.type("still editable");
    await expect(editor).toContainText("still editable");
  });
});
