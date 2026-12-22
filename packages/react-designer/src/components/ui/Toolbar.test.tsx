import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
// Through the TextMenu, as the app loads it: Toolbar alone hits an import cycle.
import "./TextMenu";
import { Toolbar } from "./Toolbar";

describe("Toolbar.Button disabled", () => {
  const renderDisabled = (onClick = vi.fn()) => {
    render(
      <Toolbar.Button tooltip="An Adaptive card can't show this." disabled onClick={onClick}>
        Q
      </Toolbar.Button>
    );
    return { button: screen.getByRole("button"), onClick };
  };

  it("keeps the press from blurring the editor, so the toolbar and tooltip stay", () => {
    const { button } = renderDisabled();

    // A native disabled button drops its mousedown, and the click then blurs the editor.
    expect(button).not.toBeDisabled();
    const press = new MouseEvent("mousedown", { bubbles: true, cancelable: true });
    button.dispatchEvent(press);
    expect(press.defaultPrevented).toBe(true);
  });

  it("does nothing on click", () => {
    const { button, onClick } = renderDisabled();

    fireEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("still reads as disabled", () => {
    const { button } = renderDisabled();

    expect(button).toHaveAttribute("aria-disabled", "true");
    expect(button.className).toContain("aria-disabled:courier-opacity-50");
  });

  it("runs its action when enabled", () => {
    const onClick = vi.fn();
    render(
      <Toolbar.Button tooltip="Bold" onClick={onClick}>
        B
      </Toolbar.Button>
    );

    fireEvent.click(screen.getByRole("button"));
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button")).not.toHaveAttribute("aria-disabled");
  });
});
