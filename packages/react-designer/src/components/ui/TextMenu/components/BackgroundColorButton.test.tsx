import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { Provider, createStore } from "jotai";
import { emailFormattingEnabledAtom } from "@/components/TemplateEditor/store";
import { templateDataAtom } from "@/components/Providers/store";
import { BackgroundColorButton } from "./BackgroundColorButton";

const renderButton = (backgroundColor: string | undefined, brandPrimary?: string) => {
  const store = createStore();
  store.set(emailFormattingEnabledAtom, true);
  if (brandPrimary) {
    store.set(templateDataAtom, {
      data: { tenant: { brand: { settings: { colors: { primary: brandPrimary } } } } },
    } as never);
  }
  const onChange = vi.fn();
  render(
    <Provider store={store}>
      <div className="theme-container">
        <BackgroundColorButton backgroundColor={backgroundColor} onChange={onChange} />
      </div>
    </Provider>
  );
  fireEvent.click(screen.getByRole("button", { name: "Background color" }));
  return onChange;
};

describe("BackgroundColorButton", () => {
  it("sets the swatch's hex", () => {
    const onChange = renderButton(undefined);
    fireEvent.click(screen.getByRole("button", { name: "#FFF59D" }));
    // The picker normalizes hex to lower case.
    expect(onChange).toHaveBeenCalledWith("#fff59d");
  });

  it("removes the background color with none", () => {
    const onChange = renderButton("#FFF59D");
    fireEvent.click(screen.getByRole("button", { name: "Reset to none" }));
    expect(onChange).toHaveBeenCalledWith(null);
  });

  it("stores a brand swatch as the hex it stands for, since the renderer drops brand refs", () => {
    const onChange = renderButton(undefined, "#123456");
    const brandSwatch = screen
      .getAllByRole("button")
      .find((b) => (b as HTMLElement).style.backgroundColor === "rgb(18, 52, 86)");
    expect(brandSwatch).toBeDefined();
    fireEvent.click(brandSwatch!);
    expect(onChange).toHaveBeenCalledWith("#123456");
  });

  it("shows a highlighter over a bar of the current background color", () => {
    renderButton("#FFF59D");
    const bar = screen.getAllByTestId("color-bar")[0];
    expect(bar.style.backgroundColor).toMatch(/^(#fff59d|rgb\(255, 245, 157\))$/i);
  });

  it("shows an empty bar when there is no background color", () => {
    renderButton(undefined);
    expect(screen.getAllByTestId("color-bar")[0].style.backgroundColor).toBe("transparent");
  });

  const openIn = (placement: string | null) => {
    const store = createStore();
    store.set(emailFormattingEnabledAtom, true);
    render(
      <Provider store={store}>
        <div className="theme-container">
          <div {...(placement ? { "data-placement": placement } : {})}>
            <BackgroundColorButton backgroundColor={undefined} onChange={vi.fn()} />
          </div>
        </div>
      </Provider>
    );
    fireEvent.click(screen.getByRole("button", { name: "Background color" }));
    return document.querySelector("[data-radix-popper-content-wrapper] [data-side]");
  };

  it("opens the picker above the toolbar, away from the text it colors", () => {
    expect(openIn("top")?.getAttribute("data-side")).toBe("top");
  });

  it("opens the picker below when the toolbar has flipped below the text", () => {
    expect(openIn("bottom")?.getAttribute("data-side")).toBe("bottom");
  });
});
