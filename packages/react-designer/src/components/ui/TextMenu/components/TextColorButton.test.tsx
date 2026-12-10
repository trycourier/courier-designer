import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { Provider, createStore } from "jotai";
import { templateDataAtom } from "@/components/Providers/store";
import { TextColorButton } from "./TextColorButton";

const renderButton = (color: string | undefined, brandPrimary?: string) => {
  const store = createStore();
  if (brandPrimary) {
    store.set(templateDataAtom, {
      data: { tenant: { brand: { settings: { colors: { primary: brandPrimary } } } } },
    } as never);
  }
  render(
    <Provider store={store}>
      <div className="theme-container">
        <TextColorButton color={color} onChange={vi.fn()} />
      </div>
    </Provider>
  );
};

describe("TextColorButton icon", () => {
  it("shows an A over a bar of the current text color", () => {
    renderButton("#ef4444");
    expect(screen.getByTestId("text-color-icon")).toBeInTheDocument();
    expect(screen.getByTestId("color-bar").style.backgroundColor).toMatch(
      /^(#ef4444|rgb\(239, 68, 68\))$/i
    );
  });

  it("keeps the letter in the toolbar's own color instead of the picked color", () => {
    renderButton("#ffffff");
    const svg = screen.getByTestId("text-color-icon").querySelector("svg")!;
    expect(svg.getAttribute("stroke")).toBe("currentColor");
    expect(svg.getAttribute("style")).toBeNull();
  });

  it("outlines the bar so white and near-black stay visible", () => {
    renderButton("#ffffff");
    expect(screen.getByTestId("color-bar").style.boxShadow).toContain("inset");
  });

  it("shows the toolbar's ink when no color is set", () => {
    renderButton(undefined);
    expect(screen.getByTestId("color-bar").style.backgroundColor.toLowerCase()).toBe(
      "currentcolor"
    );
  });

  it("shows the hex a brand color stands for", () => {
    renderButton("{brand.colors.primary}", "#123456");
    expect(screen.getByTestId("color-bar").style.backgroundColor).toMatch(
      /^(#123456|rgb\(18, 52, 86\))$/i
    );
  });

  it("keeps its accessible name", () => {
    renderButton(undefined);
    expect(screen.getByRole("button", { name: "Text color" })).toBeInTheDocument();
  });

  const openIn = (placement: string) => {
    render(
      <Provider store={createStore()}>
        <div className="theme-container">
          <div data-placement={placement}>
            <TextColorButton color={undefined} onChange={vi.fn()} />
          </div>
        </div>
      </Provider>
    );
    fireEvent.click(screen.getByRole("button", { name: "Text color" }));
    return document.querySelector("[data-radix-popper-content-wrapper] [data-side]");
  };

  it("opens the picker above the toolbar, away from the text it colors", () => {
    expect(openIn("top")?.getAttribute("data-side")).toBe("top");
  });

  it("opens the picker below when the toolbar has flipped below the text", () => {
    expect(openIn("bottom")?.getAttribute("data-side")).toBe("bottom");
  });
});
