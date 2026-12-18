// First: loading the editor first leaves `@/lib` half-initialised through an import cycle.
import { convertTiptapToElemental, type TiptapDoc } from "@/lib";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, render } from "@testing-library/react";
import { Provider, createStore } from "jotai";
import React from "react";
import EmailEditor from "./EmailEditor";
import { Editor } from "@tiptap/core";
import type { Transaction } from "@tiptap/pm/state";
import { ExtensionKit } from "@/components/extensions/extension-kit";
import { isTemplateLoadingAtom } from "@/components/Providers/store";
import type { ElementalContent, ElementalNode } from "@/types/elemental.types";
import {
  isTemplateTransitioningAtom,
  pendingAutoSaveAtom,
  subjectAtom,
  templateEditorAtom,
  templateEditorContentAtom,
} from "../../store";

interface UpdateArgs {
  editor: Editor;
  transaction?: Transaction;
}

let providerProps: { onUpdate?: (args: UpdateArgs) => void } = {};
let editor: Editor;

vi.mock("@tiptap/react", async () => ({
  ...(await vi.importActual<object>("@tiptap/react")),
  EditorProvider: ({ children, ...props }: { children: React.ReactNode }) => {
    providerProps = props;
    return <>{children}</>;
  },
  useCurrentEditor: () => ({ editor }),
}));
vi.mock("@/components/ui/TextMenu/BubbleTextMenu", () => ({ BubbleTextMenu: () => null }));
vi.mock("@/components/extensions/Link/LinkBubble", () => ({ LinkBubble: () => null }));
vi.mock("../../VariableViewModeSync", () => ({ VariableViewModeSync: () => null }));

/** The transaction the editor dispatches for `run`, as its `update` event carries it. */
const updateOf = (run: () => void): Transaction => {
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

const email = (elements: ElementalNode[]): ElementalContent => ({
  version: "2022-01-01",
  elements: [{ type: "channel", channel: "email", elements }],
});

// The editor's update is debounced by 200 ms, the subject sync by 500 ms.
describe("EmailEditor content updates", () => {
  let store: ReturnType<typeof createStore>;

  const mount = (stored: ElementalContent) => {
    store.set(templateEditorContentAtom, stored);
    render(
      <Provider store={store}>
        <EmailEditor />
      </Provider>
    );
    // The editor shows the stored content a tick after mounting.
    wait(5);
  };
  const wait = (ms: number) =>
    act(() => {
      vi.advanceTimersByTime(ms);
    });

  beforeEach(() => {
    vi.useFakeTimers();
    editor = new Editor({
      extensions: ExtensionKit(),
      content: {
        type: "doc",
        content: [{ type: "paragraph", content: [{ type: "text", text: "body" }] }],
      },
    });
    store = createStore();
    store.set(isTemplateLoadingAtom, false);
    store.set(isTemplateTransitioningAtom, false);
    store.set(subjectAtom, "Hello");
    store.set(templateEditorAtom, editor as unknown as never);
    store.set(pendingAutoSaveAtom, null);
  });

  afterEach(() => {
    // Lets the editor's module-level "own update" flag clear before the next test.
    wait(1000);
    vi.useRealTimers();
    editor.destroy();
  });

  it("writes nothing for a click that only selects a block", () => {
    // Stored in the plain shape the editor re-serialises differently.
    mount(email([{ type: "text", content: "body" }]));
    const transaction = updateOf(() =>
      editor.commands.updateSelectionState(editor.state.doc.firstChild)
    );

    act(() => providerProps.onUpdate?.({ editor, transaction }));
    wait(250);

    expect(store.get(pendingAutoSaveAtom)).toBeNull();
  });

  it("still writes a typed edit", () => {
    mount(email([{ type: "text", content: "body" }]));
    const transaction = updateOf(() => editor.commands.insertContentAt(5, "!"));

    act(() => providerProps.onUpdate?.({ editor, transaction }));
    wait(250);

    expect(JSON.stringify(store.get(pendingAutoSaveAtom))).toContain("body!");
  });

  it("writes nothing for an update when the content only lists its keys in another order", () => {
    const elements = convertTiptapToElemental(editor.getJSON() as TiptapDoc);
    mount(reorderKeys(email(elements)) as ElementalContent);

    act(() => providerProps.onUpdate?.({ editor }));
    wait(250);

    expect(store.get(pendingAutoSaveAtom)).toBeNull();
  });

  it("writes nothing on the subject sync when the content only lists its keys in another order", () => {
    mount(email([{ type: "text", content: "body" }]));
    wait(600);
    const written = store.get(templateEditorContentAtom);
    expect(store.get(pendingAutoSaveAtom)).not.toBeNull();

    act(() => {
      store.set(templateEditorContentAtom, reorderKeys(written) as ElementalContent);
      store.set(pendingAutoSaveAtom, null);
    });
    wait(600);

    expect(store.get(pendingAutoSaveAtom)).toBeNull();
  });
});
