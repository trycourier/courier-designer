import { fireEvent, render, screen } from "@testing-library/react";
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

function Harness({ editor }: { editor: ReturnType<typeof makeEditor> }) {
  const ref = useRef<HTMLDivElement>(null);
  const handlers = useToolbarKeyboard(editor as never, ref);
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
