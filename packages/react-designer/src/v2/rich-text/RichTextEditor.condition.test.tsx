import { act, fireEvent, render, screen } from "@testing-library/react";
import type { Editor, JSONContent } from "@tiptap/react";
import { useEffect, type ReactNode } from "react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import type { RenderConditionEditorProps } from "./conditional";
import { RichTextEditor } from "./RichTextEditor";

interface MockMenuProps {
  children: ReactNode;
  tippyOptions: { onCreate?: (instance: { hide: () => void }) => void };
}
const hideMenu = vi.fn();

// tippy needs a layout engine; the menu's content and being told to hide are
// what matters here.
vi.mock("@tiptap/react", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  BubbleMenu: ({ children, tippyOptions }: MockMenuProps) => {
    const { onCreate } = tippyOptions;
    useEffect(() => onCreate?.({ hide: hideMenu }), [onCreate]);
    return <div data-theme="ct-rt-bubble">{children}</div>;
  },
}));

const PRO = {
  filters: [{ source: "profile", property: "plan", operator: "EQUALS", value: "pro" }],
};
const doc = (marks?: JSONContent["marks"]): JSONContent => ({
  type: "doc",
  content: [
    { type: "paragraph", content: [{ type: "text", text: "abc", ...(marks && { marks }) }] },
  ],
});

beforeAll(() => {
  // jsdom has no layout; tippy and the anchor rect ask for one.
  Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
  Range.prototype.getBoundingClientRect = () => new DOMRect();
});

const editorOf = (container: HTMLElement) =>
  (container.querySelector(".ProseMirror") as HTMLElement & { editor: Editor }).editor;

const setup = (value: JSONContent, withSlot = true) => {
  const onChange = vi.fn();
  let slot: RenderConditionEditorProps | undefined;
  const view = render(
    <RichTextEditor
      value={value}
      onChange={onChange}
      renderConditionEditor={
        withSlot
          ? (props) => {
              slot = props;
              return <div data-testid="host-editor" />;
            }
          : undefined
      }
    />
  );
  const editor = editorOf(view.container);
  const select = (from: number, to = from) =>
    act(() => {
      editor.view.dom.focus();
      editor.commands.focus();
      editor.commands.setTextSelection({ from, to });
    });
  return { ...view, editor, onChange, select, slot: () => slot! };
};
const button = () => screen.getByRole("button", { name: "Condition" });

describe("RichTextEditor conditions", () => {
  it("shows no Condition button without a host editor, and still keeps the mark", () => {
    const { editor, select } = setup(doc([{ type: "conditional", attrs: { data: PRO } }]), false);
    select(1, 4);
    expect(screen.queryByRole("button", { name: "Condition" })).toBeNull();
    expect(editor.getJSON().content?.[0].content?.[0].marks).toEqual([
      { type: "conditional", attrs: { data: PRO } },
    ]);
  });

  it("needs a selection, or a caret in conditional text", () => {
    const { select } = setup(doc());
    select(2);
    expect(button()).toHaveAttribute("aria-disabled", "true");
    expect(button()).toHaveAttribute("title", "Select text to add a condition");
    fireEvent.click(button());
    expect(screen.queryByTestId("host-editor")).toBeNull();

    select(1, 3);
    expect(button()).toHaveAttribute("aria-disabled", "false");
  });

  it("keeps the toolbar open when the unavailable button is pressed", () => {
    const { select } = setup(doc());
    select(2);
    // A native disabled button drops its mousedown, and the click blurs the editor.
    expect(button()).not.toBeDisabled();
    expect(fireEvent.mouseDown(button())).toBe(false);
  });

  // tiptap ignores the blur that follows a press on the toolbar, so with only a
  // caret nothing else would hide it.
  it("hides the toolbar on an outside click after a toolbar button was pressed", () => {
    const { select } = setup(doc());
    select(2);
    hideMenu.mockClear();
    fireEvent.mouseDown(button());
    expect(hideMenu).not.toHaveBeenCalled();
    fireEvent.mouseDown(document.body);
    expect(hideMenu).toHaveBeenCalled();
  });

  // Collapsing the selection while the editor still has focus shows it again.
  it("hides the toolbar after it has collapsed the selection", () => {
    const { select, editor } = setup(doc());
    select(1, 3);
    let selectionWasEmpty: boolean | undefined;
    hideMenu.mockClear();
    hideMenu.mockImplementationOnce(() => (selectionWasEmpty = editor.state.selection.empty));
    fireEvent.mouseDown(document.body);
    expect(hideMenu).toHaveBeenCalledTimes(1);
    expect(selectionWasEmpty).toBe(true);
  });

  it("hides the toolbar on the outside click that closes the host editor", () => {
    const { select, slot, editor } = setup(doc([{ type: "conditional", attrs: { data: PRO } }]));
    select(2);
    fireEvent.click(button());
    act(() => editor.view.dom.blur());
    act(() => slot().onClose());
    hideMenu.mockClear();
    fireEvent.mouseDown(document.body);
    expect(hideMenu).toHaveBeenCalled();
  });

  it("writes what the host submits onto the selected text", () => {
    const { select, slot, editor, onChange } = setup(doc());
    select(1, 3);
    fireEvent.click(button());
    expect(screen.getByTestId("host-editor")).toBeInTheDocument();
    expect(slot().data).toBeUndefined();

    act(() => slot().onSubmit(PRO));
    expect(screen.queryByTestId("host-editor")).toBeNull();
    expect(editor.getJSON().content?.[0].content?.[0]).toEqual({
      type: "text",
      text: "ab",
      marks: [{ type: "conditional", attrs: { data: PRO } }],
    });
    expect(onChange).toHaveBeenCalled();
  });

  it("hands the stored condition to the host and marks the button pressed", () => {
    const { select, slot } = setup(doc([{ type: "conditional", attrs: { data: PRO } }]));
    select(2);
    expect(button()).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(button());
    expect(slot().data).toEqual(PRO);
  });

  it("keeps the selection while the host editor is used, and changes nothing on close", () => {
    const { select, slot, editor, onChange } = setup(doc());
    select(1, 3);
    fireEvent.click(button());
    onChange.mockClear();

    fireEvent.mouseDown(document.body);
    expect(editor.state.selection.empty).toBe(false);

    act(() => slot().onClose());
    expect(screen.queryByTestId("host-editor")).toBeNull();
    expect(onChange).not.toHaveBeenCalled();
  });

  it.each([
    ["the editor turns read-only", { editable: false }],
    ["the host replaces the document", { value: doc([{ type: "bold" }]) }],
  ])("ends the edit when %s", (_, change) => {
    const { select, editor, rerender } = setup(doc());
    const props = { value: doc(), renderConditionEditor: () => <div data-testid="host-editor" /> };
    select(1, 3);
    fireEvent.click(button());
    act(() => editor.view.dom.blur());

    rerender(<RichTextEditor {...props} {...change} />);
    expect(screen.queryByTestId("host-editor")).toBeNull();
    rerender(<RichTextEditor {...props} {...change} editable />);
    expect(screen.queryByTestId("host-editor")).toBeNull();
  });
});
