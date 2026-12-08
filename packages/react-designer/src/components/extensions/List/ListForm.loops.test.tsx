import { act, fireEvent, render, screen } from "@testing-library/react";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import { Provider, createStore } from "jotai";
import { beforeEach, describe, expect, it, vi } from "vitest";

const updateNodeAttributes = vi.fn();

vi.mock("../../hooks", () => ({
  useNodeAttributes: () => ({ updateNodeAttributes }),
}));

vi.mock("../../ui/FormHeader", () => ({
  FormHeader: () => null,
}));

vi.mock("../../ui/Conditions", () => ({
  ConditionsSection: () => null,
}));

import { ListForm } from "./ListForm";

globalThis.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver;

const element = (loop: string) =>
  ({
    attrs: { id: "list-1", listType: "unordered", paddingHorizontal: 0, paddingVertical: 0, loop },
    type: { name: "list" },
  }) as unknown as ProseMirrorNode;

const renderForm = (loop: string) =>
  render(
    <Provider store={createStore()}>
      <ListForm element={element(loop)} editor={null} />
    </Provider>
  );

// Radix tabs select on mousedown, not click.
const pick = async (name: "Yes" | "No") => {
  await act(async () => {
    fireEvent.mouseDown(screen.getByRole("tab", { name }), { button: 0 });
  });
};

describe("ListForm loops section", () => {
  beforeEach(() => updateNodeAttributes.mockClear());

  it("shows the Loops title, help, Enabled and no Data path when the list does not loop", () => {
    renderForm("");

    expect(screen.getByText("Loops")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Learn more" })).toBeInTheDocument();
    expect(screen.getByText("Enabled")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "No" })).toHaveAttribute("aria-selected", "true");
    expect(screen.queryByLabelText("Data path")).not.toBeInTheDocument();
  });

  it("shows a stored loop as Enabled: Yes with its data path, without rewriting it", () => {
    renderForm("data.items");

    expect(screen.getByRole("tab", { name: "Yes" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByLabelText("Data path")).toHaveValue("data.items");
    expect(updateNodeAttributes).not.toHaveBeenCalled();
  });

  it("stores the typed path as the loop string", async () => {
    renderForm("");
    await pick("Yes");
    expect(updateNodeAttributes).not.toHaveBeenCalled();

    await act(async () => {
      fireEvent.change(screen.getByLabelText("Data path"), { target: { value: "data.orders" } });
    });

    expect(updateNodeAttributes).toHaveBeenLastCalledWith(
      expect.objectContaining({ loop: "data.orders" })
    );
  });

  it("No clears the stored loop and hides the data path", async () => {
    renderForm("data.items");
    await pick("No");

    expect(updateNodeAttributes).toHaveBeenLastCalledWith(expect.objectContaining({ loop: "" }));
    expect(screen.queryByLabelText("Data path")).not.toBeInTheDocument();
  });
});
