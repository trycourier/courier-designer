import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, render } from "@testing-library/react";
import { Provider, createStore } from "jotai";
import React from "react";
import { Editor } from "@tiptap/core";
import { Document } from "@tiptap/extension-document";
import { Paragraph } from "@tiptap/extension-paragraph";
import { Text } from "@tiptap/extension-text";
import type { Transaction } from "@tiptap/pm/state";
import { Selection } from "@/components/extensions/Selection";
import { isSelectionOnlyTransaction } from "@/components/extensions/Selection/selectionOnlyTransaction";
import {
  templateEditorAtom,
  templateEditorContentAtom,
  isTemplateTransitioningAtom,
  pendingAutoSaveAtom,
} from "../store";
import { isTemplateLoadingAtom } from "../../Providers/store";
import type { ElementalContent } from "@/types/elemental.types";
import { Inbox } from "./Inbox/Inbox";
import { Slack } from "./Slack/Slack";
import { MSTeams } from "./MSTeams/MSTeams";
import { Whatsapp } from "./Whatsapp/Whatsapp";
import { Push } from "./Push/Push";
import { SMS } from "./SMS/SMS";
import { clearCanvasSelection } from "../hooks/canvasSelection";

vi.mock("@/components/extensions/extension-kit", () => ({
  ExtensionKit: vi.fn(() => []),
}));
vi.mock("../../ui/MainLayout", () => ({
  MainLayout: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock("./Channels", () => ({
  Channels: () => <div />,
}));

interface UpdateArgs {
  editor: Editor;
  transaction?: Transaction;
}

const makeEditor = (text: string) =>
  new Editor({
    extensions: [Document, Paragraph, Text, Selection],
    content: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text }] }] },
  });

/** The transaction the editor dispatches for `run`, as its `update` event carries it. */
const updateOf = (editor: Editor, run: () => void): Transaction => {
  let seen: Transaction | undefined;
  const capture = ({ transaction }: { transaction: Transaction }) => {
    seen = transaction;
  };
  editor.on("update", capture);
  run();
  editor.off("update", capture);
  if (!seen) throw new Error("no update");
  return seen;
};

// Stored in the plain shape REST and older content use, which the editor
// re-serialises differently: any re-conversion would write and save it.
const stored = (channel: string, text: string): ElementalContent => {
  const node: ElementalContent["elements"][number] = {
    type: "channel",
    channel,
    elements: [
      ...(channel === "inbox" ? [{ type: "meta" as const, title: "Title" }] : []),
      { type: "text", content: text },
    ],
  };
  return { version: "2022-01-01", elements: [node] };
};

describe("isSelectionOnlyTransaction", () => {
  let editor: Editor;
  beforeEach(() => {
    editor = makeEditor("body");
  });
  afterEach(() => editor.destroy());

  it("is true for marking the clicked block selected", () => {
    const node = editor.state.doc.firstChild;
    const tr = updateOf(editor, () => editor.commands.updateSelectionState(node));
    expect(isSelectionOnlyTransaction(tr)).toBe(true);
  });

  it("is false for typing", () => {
    const tr = updateOf(editor, () => editor.commands.insertContentAt(5, "!"));
    expect(isSelectionOnlyTransaction(tr)).toBe(false);
  });

  it("is false for an attribute other than the selection mark, or no transaction", () => {
    const tr = editor.state.tr.setNodeAttribute(0, "isSelected", true).insertText("x", 2);
    expect(isSelectionOnlyTransaction(tr)).toBe(false);
    expect(isSelectionOnlyTransaction(undefined)).toBe(false);
  });
});

const channels = [
  ["inbox", Inbox],
  ["slack", Slack],
  ["msteams", MSTeams],
  ["whatsapp", Whatsapp],
  ["push", Push],
  ["sms", SMS],
] as const;

// A click on the canvas runs updateSelectionState, which changes the doc and
// fires `update`. Saving only real edits means that must not write content.
/** Every object's keys in reverse, as a stored template may list them. */
const reorderKeys = (value: unknown): unknown =>
  Array.isArray(value)
    ? value.map(reorderKeys)
    : value && typeof value === "object"
      ? Object.fromEntries(
          Object.entries(value)
            .reverse()
            .map(([key, inner]) => [key, reorderKeys(inner)])
        )
      : value;

describe.each(channels)("the %s canvas", (channel, Channel) => {
  let store: ReturnType<typeof createStore>;
  let editor: Editor;
  let onUpdate: ((args: UpdateArgs) => void) | undefined;

  beforeEach(() => {
    store = createStore();
    store.set(isTemplateLoadingAtom, false);
    store.set(isTemplateTransitioningAtom, false);
    store.set(pendingAutoSaveAtom, null);
    store.set(templateEditorContentAtom, stored(channel, "body"));
    editor = makeEditor("body");
    store.set(templateEditorAtom, editor as unknown as never);
    const Component = Channel as unknown as React.ComponentType<Record<string, unknown>>;
    render(
      <Provider store={store}>
        <Component
          routing={{ method: "single", channels: [channel] }}
          render={(props: { onUpdate?: (args: UpdateArgs) => void }) => {
            onUpdate = props.onUpdate;
            return <div />;
          }}
        />
      </Provider>
    );
  });
  afterEach(() => editor.destroy());

  it("writes nothing for a click that only selects a block", () => {
    const before = store.get(templateEditorContentAtom);
    const transaction = updateOf(editor, () =>
      editor.commands.updateSelectionState(editor.state.doc.firstChild)
    );

    act(() => onUpdate?.({ editor, transaction }));

    expect(onUpdate).toBeDefined();
    expect(store.get(pendingAutoSaveAtom)).toBeNull();
    expect(store.get(templateEditorContentAtom)).toBe(before);
  });

  it("still writes a typed edit", () => {
    const transaction = updateOf(editor, () => editor.commands.insertContentAt(5, "!"));

    act(() => onUpdate?.({ editor, transaction }));

    expect(JSON.stringify(store.get(pendingAutoSaveAtom))).toContain("body!");
  });

  // A host that debounces onUpdate and passes only the last call: the keystroke's
  // update is followed by the selection mark on the edited block.
  it("writes a typed edit delivered only through the selection mark that followed it", () => {
    updateOf(editor, () => editor.commands.insertContentAt(5, "!"));
    const last = updateOf(editor, () =>
      editor.commands.updateSelectionState(editor.state.doc.firstChild)
    );

    act(() => onUpdate?.({ editor, transaction: last }));

    expect(JSON.stringify(store.get(pendingAutoSaveAtom))).toContain("body!");
  });

  // The same, driven by the editor's own events through a debouncing host wrapper:
  // each update restarts a 300 ms timer and only the last one is passed on.
  it("writes typing that reaches it through a debounced onUpdate", () => {
    vi.useFakeTimers();
    try {
      let timer: ReturnType<typeof setTimeout> | undefined;
      const debounced = (args: UpdateArgs) => {
        clearTimeout(timer);
        timer = setTimeout(() => onUpdate?.(args), 300);
      };
      editor.on("update", debounced);

      editor.commands.updateSelectionState(editor.state.doc.firstChild);
      act(() => {
        vi.advanceTimersByTime(300);
      });
      expect(store.get(pendingAutoSaveAtom)).toBeNull();

      editor.commands.insertContentAt(5, "!");
      editor.commands.updateSelectionState(editor.state.doc.firstChild);
      act(() => {
        vi.advanceTimersByTime(300);
      });
      expect(JSON.stringify(store.get(pendingAutoSaveAtom))).toContain("body!");
      editor.off("update", debounced);
    } finally {
      vi.useRealTimers();
    }
  });

  it("writes nothing for a later click once that edit is handled", () => {
    const typed = updateOf(editor, () => editor.commands.insertContentAt(5, "!"));
    act(() => onUpdate?.({ editor, transaction: typed }));
    store.set(pendingAutoSaveAtom, null);
    const before = store.get(templateEditorContentAtom);

    const click = updateOf(editor, () =>
      editor.commands.updateSelectionState(editor.state.doc.firstChild)
    );
    act(() => onUpdate?.({ editor, transaction: click }));

    expect(store.get(pendingAutoSaveAtom)).toBeNull();
    expect(store.get(templateEditorContentAtom)).toBe(before);
  });

  it("writes nothing when the content only lists its keys in another order", () => {
    act(() => onUpdate?.({ editor }));
    const written = store.get(templateEditorContentAtom);
    act(() => {
      store.set(templateEditorContentAtom, reorderKeys(written) as ElementalContent);
      store.set(pendingAutoSaveAtom, null);
    });

    act(() => onUpdate?.({ editor }));

    expect(store.get(pendingAutoSaveAtom)).toBeNull();
  });

  if (channel === "whatsapp") {
    // A WhatsApp button isn't in the document; clicking one clears the block selection.
    it("writes nothing for a click on a button", () => {
      editor.commands.updateSelectionState(editor.state.doc.firstChild);
      const before = store.get(templateEditorContentAtom);
      const transaction = updateOf(editor, () => clearCanvasSelection(editor, () => {}));

      act(() => onUpdate?.({ editor, transaction }));

      expect(store.get(pendingAutoSaveAtom)).toBeNull();
      expect(store.get(templateEditorContentAtom)).toBe(before);
    });
  }
});
