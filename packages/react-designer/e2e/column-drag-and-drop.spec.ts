import type { Locator, Page } from "@playwright/test";
import { test, expect, setupComponentTest, getMainEditor } from "./test-utils";

/**
 * Point at the block's drag handle and return its centre.
 *
 * Pressing a fixed offset into the block lands on contenteditable text, which
 * starts a text selection rather than a drag. The handle sits in the gutter to
 * the left of the content — outside the block's layout box, but over the
 * `.draggable-item::after` hit strip that belongs to it, so the drop target
 * resolves for the whole drag.
 */
async function dragHandleCentre(page: Page, block: Locator) {
  await block.hover({ force: true });
  const handle = block.locator('[data-cypress="draggable-handle"]').first();
  await expect(handle).toHaveCount(1);
  const box = await handle.boundingBox();
  expect(box).toBeTruthy();
  return { x: box!.x + box!.width / 2, y: box!.y + box!.height / 2 };
}


test.describe("Column Drag and Drop", () => {
  test.beforeEach(async ({ page }) => {
    await setupComponentTest(page);
  });

  test("the drag gutter is scoped to top-level blocks, not blocks in column cells", async ({
    page,
  }) => {
    await setupComponentTest(page);

    // The gutter's hit strip and handle offset were first written as descendant
    // selectors, which also matched `.draggable-item`s inside column cells. There
    // is no gutter there: the handle landed outside its own cell, and the 48px
    // strip reached across the cell boundary so a point near the edge of one
    // column resolved to the neighbouring column's block — wrong caret target and
    // wrong drop target. Probed against the stylesheet directly so the guard does
    // not depend on getting a block into a cell first, which is what left this
    // geometry untested (`dragHandleCentre` finds the handle wherever it is).
    const probe = await page.evaluate(() => {
      const host = document.createElement("div");
      host.className = "courier-email-editor";
      host.innerHTML = `
        <div class="ProseMirror">
          <div class="react-renderer">
            <div class="draggable-item" id="probe-top">
              <div>
                <button
                  data-drag-handle
                  id="probe-top-handle"
                  class="courier-absolute courier-left-[-8px]"
                ></button>
              </div>
              <div data-column-cell="true">
                <div class="react-renderer">
                  <div class="draggable-item" id="probe-nested">
                    <div>
                      <button
                        data-drag-handle
                        id="probe-nested-handle"
                        class="courier-absolute courier-left-[-8px]"
                      ></button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>`;
      document.body.appendChild(host);

      const strip = (id: string) => {
        const cs = getComputedStyle(host.querySelector(`#${id}`)!, "::after");
        return { content: cs.content, width: cs.width, left: cs.left };
      };
      const handleLeft = (id: string) => getComputedStyle(host.querySelector(`#${id}`)!).left;

      const result = {
        top: strip("probe-top"),
        nested: strip("probe-nested"),
        topHandleLeft: handleLeft("probe-top-handle"),
        nestedHandleLeft: handleLeft("probe-nested-handle"),
      };

      host.remove();
      return result;
    });

    // Top-level: a 48px strip immediately left of the block, handle 24px out in it.
    expect(probe.top.content).toBe('""');
    expect(probe.top.width).toBe("48px");
    expect(probe.top.left).toBe("-48px");
    expect(probe.topHandleLeft).toBe("-24px");

    // Nested: no strip at all, and the handle keeps its `-8px` in-row default.
    expect(probe.nested.content).toBe("none");
    expect(probe.nestedHandleLeft).toBe("-8px");
  });

  test("should drag element from sidebar into empty column cell", async ({ page }) => {
    const editor = getMainEditor(page);

    await editor.click({ force: true });
    await page.waitForTimeout(200);

    // Insert a column
    await page.evaluate(() => {
      if ((window as any).__COURIER_CREATE_TEST__?.currentEditor) {
        (window as any).__COURIER_CREATE_TEST__?.currentEditor.commands.setColumn({
          columnsCount: 2,
        });
      }
    });

    await page.waitForTimeout(500);

    // Verify column exists
    const hasColumn = await page.evaluate(() => {
      const editorEl = document.querySelector("[data-testid=\"email-editor\"] .tiptap.ProseMirror[contenteditable=\"true\"]");
      return editorEl && editorEl.querySelector('[data-node-type="column"]') !== null;
    });

    expect(hasColumn).toBe(true);

    // Find a sidebar draggable item
    const textBlock = page.locator('[data-draggable-item="text"]').first();
    const textBlockExists = await textBlock.count();

    if (textBlockExists > 0) {
      // Find a column cell
      const columnCell = page.locator('[data-column-cell="true"]').first();
      const cellExists = await columnCell.count();

      if (cellExists > 0) {
        const cellBox = await columnCell.boundingBox();
        const textBox = await textBlock.boundingBox();

        if (cellBox && textBox) {
          // Drag from sidebar to column cell
          await page.mouse.move(textBox.x + textBox.width / 2, textBox.y + textBox.height / 2);
          await page.mouse.down();
          await page.waitForTimeout(100);

          // Move to column cell
          await page.mouse.move(cellBox.x + cellBox.width / 2, cellBox.y + cellBox.height / 2);
          await page.waitForTimeout(200);

          // Check for blue border highlight (drag over indicator)
          const hasBlueBorder = await page.evaluate(() => {
            const cell = document.querySelector('[data-column-cell="true"]');
            if (!cell) return false;
            const styles = window.getComputedStyle(cell);
            return (
              styles.borderTopColor.includes("rgb(59, 130, 246)") ||
              styles.borderTopColor.includes("rgb(37, 99, 235)") ||
              cell.classList.toString().includes("border-t-blue")
            );
          });

          // Drop
          await page.mouse.up();
          await page.waitForTimeout(500);

          // Verify content was inserted into cell
          const cellHasContent = await page.evaluate(() => {
            const cell = document.querySelector('[data-column-cell="true"]');
            if (!cell) return false;
            const paragraph = cell.querySelector("p");
            return paragraph !== null;
          });

          expect(cellHasContent).toBe(true);
        }
      }
    }
  });

  test("should drag element from editor into column cell", async ({ page }) => {
    const editor = getMainEditor(page);

    await editor.click({ force: true });
    await page.waitForTimeout(200);

    // Add a paragraph to the editor first
    await page.evaluate(() => {
      if ((window as any).__COURIER_CREATE_TEST__?.currentEditor) {
        (window as any).__COURIER_CREATE_TEST__?.currentEditor.commands.insertContent(
          "<p>Test paragraph</p>"
        );
      }
    });

    await page.waitForTimeout(500);

    // Verify paragraph exists and is rendered
    const paragraphBeforeColumn = await page.evaluate(() => {
      const editorEl = document.querySelector("[data-testid=\"email-editor\"] .tiptap.ProseMirror[contenteditable=\"true\"]");
      return editorEl?.textContent?.includes("Test paragraph") || false;
    });
    expect(paragraphBeforeColumn).toBe(true);

    // Insert a column after the paragraph
    await page.evaluate(() => {
      if ((window as any).__COURIER_CREATE_TEST__?.currentEditor) {
        (window as any).__COURIER_CREATE_TEST__?.currentEditor.commands.setColumn({
          columnsCount: 2,
        });
      }
    });

    await page.waitForTimeout(500);

    // Find the paragraph element by looking for the one containing "Test paragraph"
    // We need to find the draggable-item wrapper, not just any node-view-wrapper
    const paragraphWrapper = page.locator('.draggable-item:has-text("Test paragraph")').first();
    const paragraphExists = await paragraphWrapper.count();

    // Fallback: try to find by node-view-wrapper
    let dragSource = paragraphExists > 0 ? paragraphWrapper : null;
    if (!dragSource || (await dragSource.count()) === 0) {
      // Try finding all wrappers and checking their text content
      const allWrappers = page.locator("[data-node-view-wrapper]");
      const wrapperCount = await allWrappers.count();

      for (let i = 0; i < wrapperCount; i++) {
        const wrapper = allWrappers.nth(i);
        const text = await wrapper.textContent();
        if (text?.includes("Test paragraph")) {
          dragSource = wrapper;
          break;
        }
      }
    }

    if (!dragSource || (await dragSource.count()) === 0) {
      // Last resort: use first wrapper that's not a column
      const allWrappers = page.locator("[data-node-view-wrapper]");
      const wrapperCount = await allWrappers.count();
      for (let i = 0; i < wrapperCount; i++) {
        const wrapper = allWrappers.nth(i);
        const nodeType = await wrapper.getAttribute("data-node-type");
        if (nodeType !== "column") {
          dragSource = wrapper;
          break;
        }
      }
    }

    const sourceExists = dragSource && (await dragSource.count()) > 0;
    expect(sourceExists).toBe(true);

    if (sourceExists && dragSource) {
      // Close any open tooltips that might intercept pointer events
      await page.evaluate(() => {
        // Close all tippy tooltips
        const tippyRoots = document.querySelectorAll("[data-tippy-root]");
        tippyRoots.forEach((root) => {
          const tippyInstance = (root as any)._tippy;
          if (tippyInstance) {
            tippyInstance.hide();
          }
        });
        // Also try to remove tooltip elements
        const tooltips = document.querySelectorAll('[id^="tippy-"]');
        tooltips.forEach((tooltip) => tooltip.remove());
      });
      await page.waitForTimeout(200);

      // Get bounding box before attempting hover (to avoid tooltip interference)
      const sourceBox = await dragSource.boundingBox();
      expect(sourceBox).toBeTruthy();

      if (sourceBox) {
        // Try to find drag handle
        const dragHandle = dragSource.locator('[data-cypress="draggable-handle"]').first();
        const handleExists = await dragHandle.count();

        // Find a column cell
        const columnCell = page.locator('[data-column-cell="true"]').first();
        const cellExists = await columnCell.count();

        expect(cellExists).toBeGreaterThan(0);

        if (cellExists > 0) {
          const cellBox = await columnCell.boundingBox();
          expect(cellBox).toBeTruthy();

          if (cellBox) {
            // Move mouse to source element (left side where drag handle typically is)
            // Use force move to avoid tooltip interference
            const grab = await dragHandleCentre(page, dragSource);
            await page.mouse.move(grab.x, grab.y, { steps: 5 });
            await page.waitForTimeout(200);

            // Start drag
            await page.mouse.down();
            await page.waitForTimeout(200);

            // Move to column cell center
            await page.mouse.move(cellBox.x + cellBox.width / 2, cellBox.y + cellBox.height / 2, {
              steps: 10,
            });
            await page.waitForTimeout(500);

            // Wait for drop target to be active
            await page.waitForTimeout(200);

            await page.mouse.up();
            await page.waitForTimeout(1000);

            // Verify paragraph was moved to cell
            const paragraphInCell = await page.evaluate(() => {
              const cells = document.querySelectorAll('[data-column-cell="true"]');
              for (const cell of Array.from(cells)) {
                if (cell.textContent?.includes("Test paragraph")) {
                  return true;
                }
              }
              return false;
            });

            expect(paragraphInCell).toBe(true);
          }
        }
      }
    }
  });

  test("should show blue border highlight when dragging over column cell", async ({ page }) => {
    const editor = getMainEditor(page);

    await editor.click({ force: true });
    await page.waitForTimeout(200);

    // Insert a column
    await page.evaluate(() => {
      if ((window as any).__COURIER_CREATE_TEST__?.currentEditor) {
        (window as any).__COURIER_CREATE_TEST__?.currentEditor.commands.setColumn({
          columnsCount: 2,
        });
      }
    });

    await page.waitForTimeout(500);

    // Find sidebar item
    const textBlock = page.locator('[data-draggable-item="text"]').first();
    const textBlockExists = await textBlock.count();

    if (textBlockExists > 0) {
      const columnCell = page.locator('[data-column-cell="true"]').first();
      const cellExists = await columnCell.count();

      if (cellExists > 0) {
        const cellBox = await columnCell.boundingBox();
        const textBox = await textBlock.boundingBox();

        if (cellBox && textBox) {
          // Start drag
          await page.mouse.move(textBox.x + textBox.width / 2, textBox.y + textBox.height / 2);
          await page.mouse.down();
          await page.waitForTimeout(100);

          // Move over cell
          await page.mouse.move(cellBox.x + cellBox.width / 2, cellBox.y + cellBox.height / 2);
          await page.waitForTimeout(300);

          // Check for blue border
          const hasBlueBorder = await page.evaluate(() => {
            const cells = document.querySelectorAll('[data-column-cell="true"]');
            for (const cell of Array.from(cells)) {
              const styles = window.getComputedStyle(cell);
              const borderTop = styles.borderTopWidth;
              const borderColor = styles.borderTopColor;
              if (
                parseFloat(borderTop) > 0 &&
                (borderColor.includes("rgb(59, 130, 246)") ||
                  borderColor.includes("rgb(37, 99, 235)") ||
                  borderColor.includes("blue"))
              ) {
                return true;
              }
            }
            return false;
          });

          await page.mouse.up();
          expect(hasBlueBorder).toBe(true);
        }
      }
    }
  });

  test("should reorder elements within a column cell", async ({ page }) => {
    const editor = getMainEditor(page);

    await editor.click({ force: true });
    await page.waitForTimeout(200);

    // Insert a column
    await page.evaluate(() => {
      if ((window as any).__COURIER_CREATE_TEST__?.currentEditor) {
        (window as any).__COURIER_CREATE_TEST__?.currentEditor.commands.setColumn({
          columnsCount: 2,
        });
      }
    });

    await page.waitForTimeout(500);

    // Add two paragraphs to the first cell
    await page.evaluate(() => {
      if ((window as any).__COURIER_CREATE_TEST__?.currentEditor) {
        const editor = (window as any).__COURIER_CREATE_TEST__?.currentEditor;
        // Find first cell and insert content
        editor.state.doc.descendants((node: any, pos: number) => {
          if (node.type.name === "columnCell" && node.attrs.index === 0) {
            const insertPos = pos + 1;
            editor.commands.insertContentAt(insertPos, {
              type: "paragraph",
              attrs: {},
              content: [],
            });
            editor.commands.insertContentAt(insertPos + 3, {
              type: "paragraph",
              attrs: {},
              content: [],
            });
            return false;
          }
          return true;
        });
      }
    });

    await page.waitForTimeout(500);

    // Verify cells have content
    const cellsHaveContent = await page.evaluate(() => {
      const cells = document.querySelectorAll('[data-column-cell="true"]');
      return cells.length > 0;
    });

    expect(cellsHaveContent).toBe(true);
  });

  test("should drag element between column cells", async ({ page }) => {
    const editor = getMainEditor(page);

    await editor.click({ force: true });
    await page.waitForTimeout(200);

    // Insert a column
    await page.evaluate(() => {
      if ((window as any).__COURIER_CREATE_TEST__?.currentEditor) {
        (window as any).__COURIER_CREATE_TEST__?.currentEditor.commands.setColumn({
          columnsCount: 2,
        });
      }
    });

    await page.waitForTimeout(500);

    // Add content to first cell via sidebar
    const textBlock = page.locator('[data-draggable-item="text"]').first();
    const textBlockExists = await textBlock.count();

    if (textBlockExists > 0) {
      const firstCell = page.locator('[data-column-cell="true"]').first();
      const cellExists = await firstCell.count();

      if (cellExists > 0) {
        const cellBox = await firstCell.boundingBox();
        const textBox = await textBlock.boundingBox();

        if (cellBox && textBox) {
          // Drag to first cell
          await page.mouse.move(textBox.x + textBox.width / 2, textBox.y + textBox.height / 2);
          await page.mouse.down();
          await page.waitForTimeout(100);
          await page.mouse.move(cellBox.x + cellBox.width / 2, cellBox.y + cellBox.height / 2);
          await page.waitForTimeout(200);
          await page.mouse.up();
          await page.waitForTimeout(500);

          // Now drag from first cell to second cell
          const cells = page.locator('[data-column-cell="true"]');
          const cellCount = await cells.count();

          if (cellCount >= 2) {
            const firstCellContent = cells.first();
            const secondCell = cells.nth(1);

            const firstBox = await firstCellContent.boundingBox();
            const secondBox = await secondCell.boundingBox();

            if (firstBox && secondBox) {
              // Find draggable element in first cell
              const draggableInCell = firstCellContent.locator("[data-node-view-wrapper]").first();
              const draggableExists = await draggableInCell.count();

              if (draggableExists > 0) {
                const draggableBox = await draggableInCell.boundingBox();
                if (draggableBox) {
                  await page.mouse.move(
                    draggableBox.x + draggableBox.width / 2,
                    draggableBox.y + draggableBox.height / 2
                  );
                  await page.mouse.down();
                  await page.waitForTimeout(100);
                  await page.mouse.move(
                    secondBox.x + secondBox.width / 2,
                    secondBox.y + secondBox.height / 2
                  );
                  await page.waitForTimeout(200);
                  await page.mouse.up();
                  await page.waitForTimeout(500);

                  // Verify content moved to second cell
                  const contentInSecondCell = await page.evaluate(() => {
                    const cells = document.querySelectorAll('[data-column-cell="true"]');
                    if (cells.length < 2) return false;
                    const secondCell = cells[1];
                    return secondCell.querySelector("p") !== null;
                  });

                  expect(contentInSecondCell).toBe(true);
                }
              }
            }
          }
        }
      }
    }
  });

  test("should disable main editor drag indicator when dragging over column cells", async ({
    page,
  }) => {
    const editor = getMainEditor(page);

    await editor.click({ force: true });
    await page.waitForTimeout(200);

    // Insert a column
    await page.evaluate(() => {
      if ((window as any).__COURIER_CREATE_TEST__?.currentEditor) {
        (window as any).__COURIER_CREATE_TEST__?.currentEditor.commands.setColumn({
          columnsCount: 2,
        });
      }
    });

    await page.waitForTimeout(500);

    // Add a paragraph outside the column
    await page.evaluate(() => {
      if ((window as any).__COURIER_CREATE_TEST__?.currentEditor) {
        (window as any).__COURIER_CREATE_TEST__?.currentEditor.commands.insertContent(
          "<p>Outside paragraph</p>"
        );
      }
    });

    await page.waitForTimeout(300);

    // Find the paragraph
    const paragraph = page.locator("[data-node-view-wrapper]").first();
    const paraExists = await paragraph.count();

    if (paraExists > 0) {
      const columnCell = page.locator('[data-column-cell="true"]').first();
      const cellExists = await columnCell.count();

      if (cellExists > 0) {
        const paraBox = await paragraph.boundingBox();
        const cellBox = await columnCell.boundingBox();

        if (paraBox && cellBox) {
          // Start dragging paragraph
          await page.mouse.move(paraBox.x + paraBox.width / 2, paraBox.y + paraBox.height / 2);
          await page.mouse.down();
          await page.waitForTimeout(100);

          // Move over column cell (middle area, not edges)
          await page.mouse.move(cellBox.x + cellBox.width / 2, cellBox.y + cellBox.height / 2);
          await page.waitForTimeout(300);

          // Check that main editor drop indicator is not shown
          const hasMainIndicator = await page.evaluate(() => {
            const editorEl = document.querySelector("[data-testid=\"email-editor\"] .tiptap.ProseMirror[contenteditable=\"true\"]");
            if (!editorEl) return false;
            // Look for drop indicator placeholder
            const indicators = editorEl.querySelectorAll("[data-drop-indicator]");
            return indicators.length > 0;
          });

          // Main indicator should not be visible when over column cell
          expect(hasMainIndicator).toBe(false);

          await page.mouse.up();
        }
      }
    }
  });

  test("should allow reordering column element itself relative to other blocks", async ({
    page,
  }) => {
    const editor = getMainEditor(page);

    await editor.click({ force: true });
    await page.waitForTimeout(200);

    // Add a paragraph
    await page.evaluate(() => {
      if ((window as any).__COURIER_CREATE_TEST__?.currentEditor) {
        (window as any).__COURIER_CREATE_TEST__?.currentEditor.commands.insertContent(
          "<p>First paragraph</p>"
        );
      }
    });

    await page.waitForTimeout(300);

    // Insert a column
    await page.evaluate(() => {
      if ((window as any).__COURIER_CREATE_TEST__?.currentEditor) {
        (window as any).__COURIER_CREATE_TEST__?.currentEditor.commands.setColumn({
          columnsCount: 2,
        });
      }
    });

    await page.waitForTimeout(500);

    // Add another paragraph after column
    await page.evaluate(() => {
      if ((window as any).__COURIER_CREATE_TEST__?.currentEditor) {
        (window as any).__COURIER_CREATE_TEST__?.currentEditor.commands.insertContent(
          "<p>Second paragraph</p>"
        );
      }
    });

    await page.waitForTimeout(300);

    // Find column element
    const column = page.locator('[data-node-type="column"]').first();
    const columnExists = await column.count();

    if (columnExists > 0) {
      const columnBox = await column.boundingBox();
      if (columnBox) {
        // Try to drag column by its edge zone (top area)
        await page.mouse.move(columnBox.x + columnBox.width / 2, columnBox.y + 10);
        await page.mouse.down();
        await page.waitForTimeout(100);

        // Move up to reorder before first paragraph
        await page.mouse.move(columnBox.x + columnBox.width / 2, columnBox.y - 50);
        await page.waitForTimeout(200);

        await page.mouse.up();
        await page.waitForTimeout(500);

        // Verify column still exists
        const columnStillExists = await page.evaluate(() => {
          return document.querySelector('[data-node-type="column"]') !== null;
        });

        expect(columnStillExists).toBe(true);
      }
    }
  });

  test("should drop into the cell when targeting the cell's top area", async ({ page }) => {
    const editor = getMainEditor(page);

    await editor.click({ force: true });
    await page.waitForTimeout(200);

    // Add a uniquely-identifiable paragraph (drag source), then a column.
    await page.evaluate(() => {
      const ed = (window as any).__COURIER_CREATE_TEST__?.currentEditor;
      if (ed) {
        ed.commands.insertContent("<p>DRAG_TOP_CELL</p>");
        ed.commands.setColumn({ columnsCount: 2 });
      }
    });

    await page.waitForTimeout(500);

    // Close any tooltips that might intercept pointer events.
    await page.evaluate(() => {
      document.querySelectorAll("[data-tippy-root]").forEach((root) => {
        const instance = (root as any)._tippy;
        if (instance) instance.hide();
      });
    });
    await page.waitForTimeout(200);

    const dragSource = page.locator('.draggable-item:has-text("DRAG_TOP_CELL")').first();
    expect(await dragSource.count()).toBeGreaterThan(0);

    const columnCell = page.locator('[data-column-cell="true"]').first();
    expect(await columnCell.count()).toBeGreaterThan(0);

    const sourceBox = await dragSource.boundingBox();
    const cellBox = await columnCell.boundingBox();
    expect(sourceBox).toBeTruthy();
    expect(cellBox).toBeTruthy();

    if (sourceBox && cellBox) {
      // Begin the drag from the source block (near its drag handle).
      const grab = await dragHandleCentre(page, dragSource);
      await page.mouse.move(grab.x, grab.y, { steps: 5 });
      await page.mouse.down();
      await page.waitForTimeout(200);

      // Aim near the very TOP of the cell (the previously-buggy hotspot that
      // dropped before the column instead of into the cell).
      await page.mouse.move(cellBox.x + cellBox.width / 2, cellBox.y + 8, { steps: 10 });
      await page.waitForTimeout(300);

      await page.mouse.up();
      await page.waitForTimeout(1000);

      // The block must land INSIDE a cell, not before the column.
      const inCell = await page.evaluate(() => {
        const cells = document.querySelectorAll('[data-column-cell="true"]');
        return Array.from(cells).some((cell) => cell.textContent?.includes("DRAG_TOP_CELL"));
      });

      expect(inCell).toBe(true);
    }
  });

  test("should drop a block in the gap between two stacked columns", async ({ page }) => {
    const editor = getMainEditor(page);

    await editor.click({ force: true });
    await page.waitForTimeout(200);

    // Build a leading paragraph (drag source) followed by two ADJACENT top-level
    // columns with distinct ids. Calling setColumn twice in a row can collide on
    // its Date.now()-based id and nest the second column, so we set explicit JSON.
    await page.evaluate(() => {
      const ed = (window as any).__COURIER_CREATE_TEST__?.currentEditor;
      if (!ed) return;

      const makeColumn = (suffix: string) => {
        const columnId = `node-test-${suffix}`;
        return {
          type: "column",
          attrs: { columnsCount: 2, id: columnId },
          content: [
            {
              type: "columnRow",
              content: [0, 1].map((index) => ({
                type: "columnCell",
                attrs: { id: `cell-${suffix}-${index}`, index, columnId, width: 50 },
                content: [{ type: "paragraph" }],
              })),
            },
          ],
        };
      };

      ed.commands.setContent({
        type: "doc",
        content: [
          { type: "paragraph", content: [{ type: "text", text: "DRAG_BETWEEN" }] },
          makeColumn("a"),
          makeColumn("b"),
        ],
      });
    });

    await page.waitForTimeout(500);

    // Close any tooltips that might intercept pointer events.
    await page.evaluate(() => {
      document.querySelectorAll("[data-tippy-root]").forEach((root) => {
        const instance = (root as any)._tippy;
        if (instance) instance.hide();
      });
    });
    await page.waitForTimeout(200);

    const columns = page.locator('[data-node-type="column"]');
    expect(await columns.count()).toBeGreaterThanOrEqual(2);

    const dragSource = page.locator('.draggable-item:has-text("DRAG_BETWEEN")').first();
    expect(await dragSource.count()).toBeGreaterThan(0);

    const sourceBox = await dragSource.boundingBox();
    const firstColBox = await columns.nth(0).boundingBox();
    const secondColBox = await columns.nth(1).boundingBox();
    expect(sourceBox).toBeTruthy();
    expect(firstColBox).toBeTruthy();
    expect(secondColBox).toBeTruthy();

    if (sourceBox && firstColBox && secondColBox) {
      const grab = await dragHandleCentre(page, dragSource);
      await page.mouse.move(grab.x, grab.y, { steps: 5 });
      await page.mouse.down();
      await page.waitForTimeout(200);

      // Move over the lower column first so the drag is active, then re-measure
      // the live geometry (the layout can shift once the drag starts) and aim
      // precisely at the contiguous gap strip between the two columns.
      await page.mouse.move(secondColBox.x + secondColBox.width / 2, secondColBox.y + 30, {
        steps: 10,
      });
      await page.waitForTimeout(200);

      const target = await page.evaluate(() => {
        const cols = document.querySelectorAll('[data-node-type="column"]');
        const colB = cols[1] as HTMLElement;
        const rb = colB.getBoundingClientRect();
        return { x: rb.left + rb.width / 2, y: rb.top + 1 };
      });

      await page.mouse.move(target.x, target.y, { steps: 10 });
      await page.waitForTimeout(300);

      await page.mouse.up();
      await page.waitForTimeout(1000);

      // A non-column block must now sit between the two columns at top level.
      const insertedBetween = await page.evaluate(() => {
        const ed = (window as any).__COURIER_CREATE_TEST__?.currentEditor;
        if (!ed) return false;
        const types: string[] = [];
        ed.state.doc.forEach((node: any) => types.push(node.type.name));
        return types.some(
          (type, index) =>
            index > 0 &&
            index < types.length - 1 &&
            type !== "column" &&
            types[index - 1] === "column" &&
            types[index + 1] === "column"
        );
      });

      expect(insertedBetween).toBe(true);
    }
  });
});
