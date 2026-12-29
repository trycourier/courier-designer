import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useRef } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { textMenuChain, textMenuHasFocus } from "@/components/utils/editorFocus";
import { useToolbarKeyboard } from "./useToolbarKeyboard";

function makeEditor() {
  const dom = document.createElement("div");
  dom.tabIndex = 0;
  document.body.appendChild(dom);
  const chainFocus = vi.fn();
  const chain = { focus: () => (chainFocus(), chain) };
  return { view: { dom }, commands: { focus: vi.fn() }, chain: () => chain, chainFocus };
}

/** As Tiptap does: Escape blurs the editor. */
function leaveWithEscape(dom: HTMLElement) {
  dom.focus();
  fireEvent.keyDown(dom, { key: "Escape" });
  dom.blur();
}

function Harness({
  editor,
  showToolbar,
}: {
  editor: ReturnType<typeof makeEditor>;
  showToolbar?: () => boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const handlers = useToolbarKeyboard(editor as never, ref, showToolbar);
  return (
    <div role="toolbar" ref={ref} {...handlers}>
      <button aria-label="Bold" />
      <button aria-label="Italic" />
      <input aria-label="Size" />
      <button aria-label="Link" />
      <div data-radix-popper-content-wrapper>
        <button aria-label="Swatch" />
      </div>
    </div>
  );
}

const button = (name: string) => screen.getByLabelText(name) as HTMLElement;

describe("useToolbarKeyboard", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("puts exactly one control in the tab order and skips popover content", () => {
    render(<Harness editor={makeEditor()} />);
    expect(button("Bold").tabIndex).toBe(0);
    expect(button("Italic").tabIndex).toBe(-1);
    expect(button("Size").tabIndex).toBe(-1);
    expect(button("Link").tabIndex).toBe(-1);
    // Popover content keeps its own tab order: the hook never touches it.
    expect(button("Swatch").hasAttribute("tabindex")).toBe(false);
  });

  it("moves with the arrow keys, wraps, and jumps with Home and End", () => {
    render(<Harness editor={makeEditor()} />);
    button("Bold").focus();

    fireEvent.keyDown(button("Bold"), { key: "ArrowRight" });
    expect(document.activeElement).toBe(button("Italic"));
    expect(button("Italic").tabIndex).toBe(0);
    expect(button("Bold").tabIndex).toBe(-1);

    fireEvent.keyDown(button("Italic"), { key: "End" });
    expect(document.activeElement).toBe(button("Link"));

    fireEvent.keyDown(button("Link"), { key: "ArrowRight" });
    expect(document.activeElement).toBe(button("Bold"));

    fireEvent.keyDown(button("Bold"), { key: "ArrowLeft" });
    expect(document.activeElement).toBe(button("Link"));

    fireEvent.keyDown(button("Link"), { key: "Home" });
    expect(document.activeElement).toBe(button("Bold"));
  });

  it("leaves arrow keys to a text field", () => {
    render(<Harness editor={makeEditor()} />);
    button("Size").focus();
    fireEvent.keyDown(button("Size"), { key: "ArrowRight" });
    expect(document.activeElement).toBe(button("Size"));
  });

  it("ignores keys from popover content", () => {
    render(<Harness editor={makeEditor()} />);
    button("Swatch").focus();
    fireEvent.keyDown(button("Swatch"), { key: "ArrowRight" });
    expect(document.activeElement).toBe(button("Swatch"));
  });

  it("returns to the editor on Escape", () => {
    const editor = makeEditor();
    render(<Harness editor={editor} />);
    button("Italic").focus();
    fireEvent.keyDown(button("Italic"), { key: "Escape" });
    expect(editor.commands.focus).toHaveBeenCalled();
  });

  it("moves from the editor to the toolbar on Alt+F10", () => {
    const editor = makeEditor();
    render(<Harness editor={editor} />);
    // jsdom lays nothing out, so give the toolbar a box to count as showing.
    const toolbar = screen.getByRole("toolbar");
    toolbar.getClientRects = () => [{}] as unknown as DOMRectList;

    editor.view.dom.focus();
    fireEvent.keyDown(editor.view.dom, { key: "F10", altKey: true });
    expect(document.activeElement).toBe(button("Bold"));

    // Plain F10 does nothing.
    editor.view.dom.focus();
    fireEvent.keyDown(editor.view.dom, { key: "F10" });
    expect(document.activeElement).toBe(editor.view.dom);
  });

  describe("Alt+F10 with the toolbar hidden", () => {
    const setup = () => {
      const editor = makeEditor();
      // Shows on a delay, as the bubble menu does.
      const showToolbar = vi.fn(() => {
        editor.view.dom.focus();
        setTimeout(() => {
          screen.getByRole("toolbar").getClientRects = () => [{}] as unknown as DOMRectList;
        }, 50);
        return true;
      });
      render(<Harness editor={editor} showToolbar={showToolbar} />);
      return { dom: editor.view.dom, showToolbar };
    };
    const pressAltF10 = (target: Element) =>
      fireEvent.keyDown(target, { key: "F10", altKey: true });

    it("shows the toolbar, then moves focus to it", async () => {
      const { dom } = setup();
      dom.focus();
      pressAltF10(dom);
      await waitFor(() => expect(document.activeElement).toBe(button("Bold")));
    });

    it("works from the page body once the editor has blurred", async () => {
      const { dom } = setup();
      leaveWithEscape(dom);
      pressAltF10(document.body);
      await waitFor(() => expect(document.activeElement).toBe(button("Bold")));
    });

    it("leaves the key alone if the user was last somewhere else on the page", () => {
      const { dom, showToolbar } = setup();
      const host = document.body.appendChild(document.createElement("input"));

      dom.focus();
      host.focus();
      pressAltF10(host);
      host.blur();
      pressAltF10(document.body);

      leaveWithEscape(dom);
      fireEvent.pointerDown(document.body);
      pressAltF10(document.body);
      expect(showToolbar).not.toHaveBeenCalled();
    });
  });

  describe("Alt+F10 straight after Escape", () => {
    const pressOnPage = () => fireEvent.keyDown(document.body, { key: "F10", altKey: true });
    const setup = () => {
      const editor = makeEditor();
      const showToolbar = vi.fn(() => true);
      render(<Harness editor={editor} showToolbar={showToolbar} />);
      return { dom: editor.view.dom, showToolbar };
    };

    it("still works after a toolbar button or a popover was clicked", () => {
      const { dom, showToolbar } = setup();
      for (const name of ["Bold", "Swatch"]) {
        dom.focus();
        fireEvent.pointerDown(button(name));
        leaveWithEscape(dom);
        pressOnPage();
      }
      expect(showToolbar).toHaveBeenCalledTimes(2);
    });

    it("does nothing for an editor the user hasn't used", () => {
      const { dom, showToolbar } = setup();
      // The brand footer takes focus and gives it back as it mounts.
      dom.focus();
      dom.blur();
      pressOnPage();
      expect(showToolbar).not.toHaveBeenCalled();
    });

    it("leaves a control inside a block alone", () => {
      const { dom, showToolbar } = setup();
      const upload = dom.appendChild(document.createElement("button"));
      upload.focus();
      fireEvent.keyDown(upload, { key: "F10", altKey: true });
      expect(showToolbar).not.toHaveBeenCalled();
      expect(document.activeElement).toBe(upload);
    });

    it("handles the key once, even if the page never sees it", () => {
      const { dom, showToolbar } = setup();
      dom.focus();
      fireEvent.keyDown(dom, { key: "F10", altKey: true });
      expect(showToolbar).toHaveBeenCalledTimes(1);

      dom.addEventListener("keydown", (event) => event.stopPropagation());
      fireEvent.keyDown(dom, { key: "F10", altKey: true });
      expect(showToolbar).toHaveBeenCalledTimes(2);
    });

    it("follows focus between two elements in one shadow root", () => {
      const editor = makeEditor();
      const { dom } = editor.view;
      const root = document.body
        .appendChild(document.createElement("div"))
        .attachShadow({ mode: "open" });
      const field = root.appendChild(document.createElement("input"));
      root.appendChild(dom);
      const showToolbar = vi.fn(() => true);
      render(<Harness editor={editor} showToolbar={showToolbar} />);

      field.focus();
      leaveWithEscape(dom);
      pressOnPage();
      expect(showToolbar).toHaveBeenCalledTimes(1);

      dom.focus();
      fireEvent.keyDown(dom, { key: "a" });
      field.focus();
      field.blur();
      pressOnPage();
      expect(showToolbar).toHaveBeenCalledTimes(1);
    });
  });

  it("registers the toolbar, so focus there counts as the editor's", () => {
    const editor = makeEditor();
    render(<Harness editor={editor} />);
    button("Bold").focus();
    expect(textMenuHasFocus(editor)).toBe(true);
    editor.view.dom.focus();
    expect(textMenuHasFocus(editor)).toBe(false);
  });

  it("keeps focus in the toolbar for keyboard use, and refocuses the editor after a pointer press", () => {
    const editor = makeEditor();
    render(<Harness editor={editor} />);

    button("Bold").focus();
    fireEvent.keyDown(button("Bold"), { key: "ArrowRight" });
    textMenuChain(editor as never);
    expect(editor.chainFocus).not.toHaveBeenCalled();

    fireEvent.pointerDown(button("Italic"));
    textMenuChain(editor as never);
    expect(editor.chainFocus).toHaveBeenCalledTimes(1);
  });
});
