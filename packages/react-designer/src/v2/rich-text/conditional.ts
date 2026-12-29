import { Mark, mergeAttributes, type Editor } from "@tiptap/core";
import type { Mark as ProseMirrorMark, Node as ProseMirrorNode } from "@tiptap/pm/model";
import { Plugin, type EditorState, type Transaction } from "@tiptap/pm/state";
import type { ReactNode } from "react";
import { ensureStyle } from "./ensure-style";

/** The host's stored condition. The editor carries it as is and never reads it. */
export type ConditionData = Record<string, unknown>;

export interface RenderConditionEditorProps {
  /** Condition being edited; undefined when adding one to the selection. */
  data: ConditionData | undefined;
  /** Where the text sits in the viewport, for placing the host's popover. */
  getAnchorRect: () => DOMRect;
  /** Writes the condition on the text (`null` removes it) and closes. */
  onSubmit: (data: ConditionData | null) => void;
  /** Closes without a change. */
  onClose: () => void;
  /** Hands focus back to the text, selection intact. */
  focusEditor: () => void;
}

export type RenderConditionEditor = (props: RenderConditionEditorProps) => ReactNode;

const DATA_ATTRIBUTE = "data-ct-conditional";

/** Underlined only while editable, so read-only previews look like the send. */
export function ensureConditionalStyle() {
  ensureStyle(
    "ct-rt-conditional-style",
    `[contenteditable="true"] [${DATA_ATTRIBUTE}]{border-bottom:2px dashed #a855f7;}`
  );
}

function parseData(value: string | null): ConditionData | null {
  try {
    const data = JSON.parse(value ?? "");
    return data && typeof data === "object" && !Array.isArray(data) ? data : null;
  } catch {
    return null;
  }
}

export const Conditional = Mark.create({
  name: "conditional",
  // Above Link (1000), so the condition wraps the links in it.
  priority: 1001,
  // Stored conditions can nest, so one text may carry several.
  excludes: "",

  addAttributes() {
    return { data: { default: null, rendered: false } };
  },

  parseHTML() {
    return [
      {
        tag: `span[${DATA_ATTRIBUTE}]`,
        getAttrs: (element) => {
          const data = parseData((element as HTMLElement).getAttribute(DATA_ATTRIBUTE));
          return data ? { data } : false;
        },
      },
    ];
  },

  renderHTML({ mark, HTMLAttributes }) {
    return [
      "span",
      mergeAttributes(HTMLAttributes, { [DATA_ATTRIBUTE]: JSON.stringify(mark.attrs.data) }),
      0,
    ];
  },

  addKeyboardShortcuts() {
    // At the end of a line, a first press leaves the condition.
    const leave = (direction: "left" | "right") => {
      const { state, view } = this.editor;
      const { empty, $from } = state.selection;
      const atEnd = empty && $from.pos === $from.end() && view.endOfTextblock(direction);
      const marks = atEnd ? marksAfterCondition(state) : null;
      if (!marks) return false;
      view.dispatch(state.tr.setStoredMarks(marks));
      return true;
    };
    // Left is for right-to-left text.
    return { ArrowRight: () => leave("right"), ArrowLeft: () => leave("left") };
  },

  addProseMirrorPlugins() {
    return [new Plugin({ appendTransaction: keepConditions })];
  },
});

const conditionsIn = (marks: readonly ProseMirrorMark[] = []): ProseMirrorMark[] =>
  marks.filter((mark) => mark.type.name === "conditional");

const conditionsOf = (node: ProseMirrorNode | null): ProseMirrorMark[] => conditionsIn(node?.marks);

/** The conditions all text in a range has; undefined when it holds none. */
function sharedConditions(
  doc: ProseMirrorNode,
  from: number,
  to: number
): ProseMirrorMark[] | undefined {
  let shared: ProseMirrorMark[] | undefined;
  doc.nodesBetween(from, to, (node) => {
    if (!node.isInline) return;
    const own = conditionsOf(node);
    shared = shared ? shared.filter((mark) => mark.isInSet(own)) : own;
  });
  return shared;
}

/** What ends a condition while typing: the marks to type with instead, or null
 *  when there is no condition to end. `keep` are the ones that go on. */
function marksAfterCondition(
  state: EditorState,
  keep: ProseMirrorMark[] = []
): ProseMirrorMark[] | null {
  const marks = state.storedMarks ?? state.selection.$from.marks();
  const rest = marks.filter((mark) => mark.type.name !== "conditional" || mark.isInSet(keep));
  return rest.length < marks.length ? rest : null;
}

/** The conditions of text typed over `from`-`to`. */
function typedConditions(
  { doc, selection, storedMarks }: Pick<EditorState, "doc" | "selection" | "storedMarks">,
  from: number,
  to: number
): ProseMirrorMark[] {
  if (storedMarks && from === selection.from && to === selection.to) {
    return conditionsIn(storedMarks);
  }
  const $from = doc.resolve(from);
  if (from === to) return conditionsIn($from.marks());
  // Pasting blocks over a whole line replaces the line itself.
  if (!$from.parent.inlineContent) return sharedConditions(doc, from, to) ?? [];
  return conditionsIn($from.marksAcross(doc.resolve(to)) ?? []);
}

/**
 * Typed text takes the conditions around it, but inserted variables, line breaks
 * and pasted content don't, and would go to everyone. Gives them the ones typed
 * text would get there. A new line takes only those of the text already on it.
 */
function keepConditions(
  transactions: readonly Transaction[],
  oldState: EditorState,
  newState: EditorState
): Transaction | null {
  const { tr } = newState;
  transactions.forEach((transaction, index) => {
    // Undo and redo bring content back as it was, and `preventUpdate` marks a
    // document set by the host.
    if (transaction.getMeta("history$")) return;
    if (transaction.getMeta("preventUpdate") !== undefined) return;
    transaction.mapping.maps.forEach((map, step) => {
      const toFinal = transaction.mapping.slice(step + 1);
      transactions.slice(index + 1).forEach((later) => toFinal.appendMapping(later.mapping));
      const doc = transaction.docs[step];
      const { selection } = oldState;
      // Stored marks hold for the first thing typed only.
      const storedMarks = index === 0 && step === 0 ? oldState.storedMarks : null;
      map.forEach((oldFrom, oldTo, from, to) => {
        for (const mark of typedConditions({ doc, selection, storedMarks }, oldFrom, oldTo)) {
          tr.addMark(toFinal.map(from, 1), toFinal.map(to, -1), mark);
        }
      });
    });
  });
  if (tr.docChanged) return tr;

  const { $from } = newState.selection;
  const atLineStart = newState.storedMarks && $from.parentOffset === 0;
  const marks = atLineStart ? marksAfterCondition(newState, conditionsOf($from.nodeAfter)) : null;
  return marks && tr.setStoredMarks(marks);
}

/** The run of siblings around `pos` that carry `mark`. */
function markRange(state: EditorState, pos: number, mark: ProseMirrorMark) {
  const $pos = state.doc.resolve(pos);
  const { parent } = $pos;
  const has = (index: number) =>
    index >= 0 && index < parent.childCount && mark.isInSet(parent.child(index).marks);

  let first = $pos.index();
  if (!has(first)) first -= 1;
  if (!has(first)) return null;
  let last = first;
  while (has(first - 1)) first -= 1;
  while (has(last + 1)) last += 1;
  return { from: $pos.posAtIndex(first), to: $pos.posAtIndex(last + 1) };
}

export interface ConditionTarget {
  from: number;
  to: number;
  /** The condition already there, or undefined when it would be a new one. */
  data: ConditionData | undefined;
  mark?: ProseMirrorMark;
}

/**
 * What the Condition control acts on: the innermost condition covering the
 * caret or the whole selection, else the bare selection. Null for a caret in
 * unconditional text.
 */
export function getConditionTarget(state: EditorState): ConditionTarget | null {
  const { from, to, empty, $from } = state.selection;

  let shared: ProseMirrorMark[] | undefined;
  if (empty) {
    const before = conditionsOf($from.nodeBefore);
    shared = before.length ? before : conditionsOf($from.nodeAfter);
  } else {
    shared = sharedConditions(state.doc, from, to);
  }

  const mark = shared?.[shared.length - 1];
  if (!mark) return empty ? null : { from, to, data: undefined };

  const start = markRange(state, from, mark);
  const end = markRange(state, to, mark);
  return {
    from: Math.min(from, start?.from ?? from),
    to: Math.max(to, end?.to ?? to),
    data: mark.attrs.data as ConditionData,
    mark,
  };
}

/** Sets (or, with `null`, removes) the condition on the current target. */
export function applyCondition(editor: Editor, data: ConditionData | null): void {
  const target = getConditionTarget(editor.state);
  if (!target) return;
  const { tr, schema } = editor.state;
  if (target.mark) tr.removeMark(target.from, target.to, target.mark);
  if (data) tr.addMark(target.from, target.to, schema.marks.conditional.create({ data }));
  if (tr.docChanged) editor.view.dispatch(tr);
}
