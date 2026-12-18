import { describe, it, expect, beforeEach } from "vitest";
import { act, render, screen } from "@testing-library/react";
import { Provider, createStore } from "jotai";
import type { ReactNode } from "react";
import { MainLayout } from "./MainLayout";
import { LoadingRendererContext, type RenderLoading, useLayoutCovered } from "./LoadingRenderer";
import { renderToasterAtom } from "@/components/Providers/store";
import { isDraggingAtom } from "@/components/TemplateEditor/store";

describe("MainLayout", () => {
  let store: ReturnType<typeof createStore>;

  const wrapper = ({ children }: { children: ReactNode }) => (
    <Provider store={store}>{children}</Provider>
  );

  const loadingOverlay = () => document.querySelector(".courier-editor-loading");

  beforeEach(() => {
    store = createStore();
    // The toaster renders a portal that is irrelevant here.
    store.set(renderToasterAtom, false);
  });

  it("renders no loading overlay when not loading", () => {
    render(<MainLayout>content</MainLayout>, { wrapper });

    expect(loadingOverlay()).toBeNull();
    expect(screen.getByText("content")).toBeInTheDocument();
  });

  it("keeps children mounted underneath the overlay", () => {
    // The overlay covers the canvas rather than replacing it — hosts relying on
    // `isLoading` to defer mount side effects would be misled.
    render(<MainLayout isLoading>content</MainLayout>, { wrapper });

    expect(loadingOverlay()).not.toBeNull();
    expect(screen.getByText("content")).toBeInTheDocument();
  });

  it("covers the toolbar by default, since it has nothing real to show yet", () => {
    // During the editor's own load the title reads "Untitled", the dropdowns are
    // empty and the buttons are live — covering that is the honest state.
    render(
      <MainLayout isLoading Header={<button>Publish</button>}>
        content
      </MainLayout>,
      { wrapper }
    );

    expect(loadingOverlay()?.className).not.toContain("courier-editor-loading-below-header");
  });

  it("starts below the toolbar when the host asks to preserve it", () => {
    // For a gate held after load, covering the toolbar would take away the
    // control the user just used.
    render(
      <MainLayout isLoading preserveHeaderWhileLoading Header={<button>Publish</button>}>
        content
      </MainLayout>,
      { wrapper }
    );

    expect(loadingOverlay()?.className).toContain("courier-editor-loading-below-header");
    expect(screen.getByText("Publish")).toBeInTheDocument();
  });

  it("covers the full area when there is no toolbar to preserve", () => {
    render(
      <MainLayout isLoading preserveHeaderWhileLoading>
        content
      </MainLayout>,
      { wrapper }
    );

    expect(loadingOverlay()?.className).not.toContain("courier-editor-loading-below-header");
  });

  it("marks the layout while a block is dragged, so the canvas frames every block", () => {
    render(<MainLayout>content</MainLayout>, { wrapper });
    const layout = () => document.querySelector(".courier-main-layout");

    expect(layout()).not.toHaveAttribute("data-dragging");

    act(() => store.set(isDraggingAtom, true));
    expect(layout()).toHaveAttribute("data-dragging", "true");

    act(() => store.set(isDraggingAtom, false));
    expect(layout()).not.toHaveAttribute("data-dragging");
  });
  describe("covering the whole editor", () => {
    const inert = () =>
      Array.from(document.querySelectorAll("[inert]")).map((el) => el.textContent);

    it("keeps the toolbar and canvas out of keyboard reach until it lifts", () => {
      const { rerender } = render(
        <MainLayout isLoading Header={<button>Publish</button>}>
          <div>canvas</div>
        </MainLayout>,
        { wrapper }
      );

      expect(inert()).toEqual(["Publish", "canvas"]);
      expect(loadingOverlay()).not.toHaveAttribute("inert");
      expect(document.querySelector(".courier-main-layout")).toHaveAttribute("aria-busy", "true");

      rerender(
        <MainLayout Header={<button>Publish</button>}>
          <div>canvas</div>
        </MainLayout>
      );
      expect(inert()).toEqual([]);
      expect(document.querySelector(".courier-main-layout")).not.toHaveAttribute("aria-busy");
    });

    it("leaves the toolbar live under a below-toolbar hold", () => {
      render(
        <MainLayout isLoading preserveHeaderWhileLoading Header={<button>Publish</button>}>
          <div>canvas</div>
        </MainLayout>,
        { wrapper }
      );

      expect(inert()).toEqual([]);
    });

    it("tells the editors inside whether they are covered", () => {
      const seen: boolean[] = [];
      const Probe = () => {
        seen.push(useLayoutCovered());
        return null;
      };
      const { rerender } = render(
        <MainLayout isLoading>
          <Probe />
        </MainLayout>,
        { wrapper }
      );
      expect(seen.at(-1)).toBe(true);

      rerender(
        <MainLayout>
          <Probe />
        </MainLayout>
      );
      expect(seen.at(-1)).toBe(false);
    });
  });

  describe("with a loading renderer", () => {
    const withRenderer =
      (renderLoading: RenderLoading) =>
      ({ children }: { children: ReactNode }) => (
        <Provider store={store}>
          <LoadingRendererContext.Provider value={renderLoading}>
            {children}
          </LoadingRendererContext.Provider>
        </Provider>
      );

    it("renders it in place of the spinner, in the same overlay", () => {
      render(<MainLayout isLoading>content</MainLayout>, {
        wrapper: withRenderer(() => <div>skeleton</div>),
      });

      expect(loadingOverlay()).toContainElement(screen.getByText("skeleton"));
      expect(screen.getByText("content")).toBeInTheDocument();
    });

    it("tells it whether the overlay covers the toolbar", () => {
      const seen: boolean[] = [];
      const renderLoading: RenderLoading = ({ coversHeader }) => {
        seen.push(coversHeader);
        return null;
      };
      const header = <button>Publish</button>;

      const { rerender } = render(
        <MainLayout isLoading Header={header}>
          content
        </MainLayout>,
        { wrapper: withRenderer(renderLoading) }
      );
      expect(seen.at(-1)).toBe(true);

      rerender(
        <MainLayout isLoading preserveHeaderWhileLoading Header={header}>
          content
        </MainLayout>
      );
      expect(seen.at(-1)).toBe(false);

      // No toolbar at all: nothing to cover.
      rerender(<MainLayout isLoading>content</MainLayout>);
      expect(seen.at(-1)).toBe(false);
    });

    it("is not called when not loading", () => {
      let calls = 0;
      render(<MainLayout>content</MainLayout>, {
        wrapper: withRenderer(() => {
          calls += 1;
          return null;
        }),
      });

      expect(calls).toBe(0);
      expect(loadingOverlay()).toBeNull();
    });
  });
});
