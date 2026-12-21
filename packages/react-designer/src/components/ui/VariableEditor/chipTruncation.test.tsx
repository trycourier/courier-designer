import { fireEvent, render } from "@testing-library/react";
import { Provider, createStore } from "jotai";
import React from "react";
import { describe, expect, it, vi } from "vitest";
import { availableVariablesAtom } from "@/components/TemplateEditor/store";
import { VariableChipBase } from "./VariableChipBase";

Element.prototype.scrollIntoView = vi.fn();
vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));

const LONG = "data.customer.shipping.address.line_one_with_suffix";

function renderChip(variableId: string) {
  const onDelete = vi.fn();
  const onUpdateAttributes = vi.fn();
  const store = createStore();
  store.set(availableVariablesAtom, { data: { name: "Ada" } });
  const utils = render(
    <Provider store={store}>
      <VariableChipBase
        variableId={variableId}
        isInvalid={false}
        onUpdateAttributes={onUpdateAttributes}
        onDelete={onDelete}
        icon={<svg />}
      />
    </Provider>
  );
  const chip = utils.container.querySelector(".courier-variable-chip") as HTMLElement;
  const label = chip.lastElementChild as HTMLElement;
  return { ...utils, chip, label, onDelete, onUpdateAttributes };
}

/**
 * The 200px cap and the ellipsis are CSS only (see chipSizing.test.ts). These
 * pin the parts that would break caret placement or deletion if the cap were
 * done in script instead.
 */
describe("a long chip at its width cap", () => {
  it("keeps the whole name in the DOM, so the stylesheet ellipses it and nothing is lost", () => {
    const { label, chip } = renderChip(LONG);
    expect(label.textContent).toBe(LONG);
    expect(label.style.maxWidth).toBe("");
    expect(chip.title).toBe(LONG);
  });

  it("puts the icon first and the label last, which the stylesheet addresses by position", () => {
    const { chip } = renderChip(LONG);
    expect(chip.children).toHaveLength(2);
    expect(chip.firstElementChild?.querySelector("svg")).not.toBeNull();
  });

  it("is marked as editing while typed in, which lifts the cap and the layer", () => {
    const { chip, label } = renderChip(LONG);
    expect(chip.classList.contains("courier-variable-chip-editing")).toBe(false);

    fireEvent.doubleClick(label);
    expect(chip.classList.contains("courier-variable-chip-editing")).toBe(true);
    expect(label.getAttribute("contenteditable")).toBe("true");
    // The full name is there to edit, not the truncated rendering.
    expect(label.textContent).toBe(LONG);

    fireEvent.keyDown(label, { key: "Escape" });
    expect(chip.classList.contains("courier-variable-chip-editing")).toBe(false);
  });

  it("still deletes on Backspace once emptied", () => {
    const { label, onDelete } = renderChip(LONG);
    fireEvent.doubleClick(label);
    label.textContent = "";
    fireEvent.input(label);
    fireEvent.keyDown(label, { key: "Backspace" });
    expect(onDelete).toHaveBeenCalledWith({ abandoned: true });
  });
});
