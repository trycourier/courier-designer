import { render, screen } from "@testing-library/react";
import React from "react";
import { describe, expect, it, vi } from "vitest";
import { VariableAutocomplete } from "./VariableAutocomplete";

Element.prototype.scrollIntoView = vi.fn();

function renderList(props: Partial<React.ComponentProps<typeof VariableAutocomplete>> = {}) {
  const anchor = document.createElement("span");
  anchor.getBoundingClientRect = () => new DOMRect(40, 80, 80, 20);
  document.body.appendChild(anchor);
  const anchorRef = { current: anchor };
  return render(
    <VariableAutocomplete
      items={["brand.color.primary", "user.brand"]}
      onSelect={vi.fn()}
      selectedIndex={0}
      anchorRef={anchorRef}
      {...props}
    />
  );
}

describe("VariableAutocomplete", () => {
  it("opens 4px below the chip, aligned to its left edge", () => {
    renderList();
    const list = screen.getByTestId("variable-autocomplete");
    expect(list.style.top).toBe("104px");
    expect(list.style.left).toBe("40px");
  });

  it("highlights the typed part of each row, wherever it matched", () => {
    renderList({ highlight: "BRAND" });
    const marks = screen.getAllByText("brand", { selector: "mark" });
    expect(marks).toHaveLength(2);
    expect(marks[0].parentElement?.textContent).toBe("brand.color.primary");
    expect(marks[1].parentElement?.textContent).toBe("user.brand");
  });

  it("marks nothing before anything is typed", () => {
    const { container } = renderList();
    expect(container.querySelector("mark")).toBeNull();
  });

  it("gives every row a leading icon", () => {
    renderList();
    for (const row of screen.getAllByRole("button")) {
      expect(row.querySelector("svg")).not.toBeNull();
    }
  });

  it("shows group headings only when variables and helpers are both listed", () => {
    const { unmount } = renderList();
    expect(screen.queryByText("Variables")).toBeNull();
    unmount();

    renderList({ items: ["user.name", "uppercase"], isHelper: (item) => item === "uppercase" });
    expect(screen.getByText("Variables")).toBeTruthy();
    expect(screen.getByText("Helpers")).toBeTruthy();
  });
});
