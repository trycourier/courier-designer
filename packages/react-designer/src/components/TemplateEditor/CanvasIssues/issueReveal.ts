import { setSelectedNodeAtom, selectedNodeAtom } from "@/components/ui/TextMenu/store";
import { issueTarget, type IssueTarget } from "@/lib/utils/handlebars/issueTarget";
import type { TemplateIssue } from "@/lib/utils/handlebars/templateIssues";
import { channelAtom, type ChannelType } from "@/store";
import type { Editor } from "@tiptap/core";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import { atom, useAtomValue, useSetAtom } from "jotai";
import { useCallback, useEffect, useRef } from "react";
import { selectedWhatsappButtonAtom } from "../Channels/Whatsapp/store";
import { blockPosition, CANVAS_TEXT_BLOCKS, selectCanvasNode } from "../hooks/canvasSelection";
import { enabledChannelsAtom, templateEditorAtom, templateEditorContentAtom } from "../store";

/** An issue waiting for its channel's canvas to show it. */
export interface IssueRevealRequest {
  issue: TemplateIssue;
  nonce: number;
}

export const issueRevealRequestAtom = atom<IssueRevealRequest | null>(null);

let nonce = 0;

/**
 * Take the author to the place an issue is fixed: switch to its channel, select
 * its block and focus the input that holds the mistake. The channel's canvas
 * does the rest once it is mounted (see `useIssueReveal`).
 */
export const revealTemplateIssueAtom = atom(null, (get, set, issue: TemplateIssue) => {
  const channel = issue.channel as ChannelType;
  if (get(channelAtom) !== channel) {
    // No canvas would take it: `template`, or a channel with no tab.
    const enabled = get(enabledChannelsAtom);
    if (issue.channel === "template" || (enabled && !enabled.includes(channel))) return;
    // As `useChannels().setChannel` does, so no sidebar of the old channel lingers.
    set(selectedNodeAtom, null);
    set(templateEditorAtom, null);
    set(channelAtom, channel);
  }
  set(issueRevealRequestAtom, { issue, nonce: ++nonce });
});

/** `revealTemplateIssueAtom` as a callback, for a host's issue list or channel icons. */
export const useRevealTemplateIssue = (): ((issue: TemplateIssue) => void) =>
  useSetAtom(revealTemplateIssueAtom);

/** Containers between a column block and the blocks inside it. */
const COLUMN_CONTAINERS = new Set(["column", "columnRow", "columnCell"]);

/** Document position of the block an issue targets, at any depth. */
export function targetPosition(editor: Editor, target: IssueTarget): number | undefined {
  const { doc } = editor.state;
  if (target.blockIndex === undefined || target.blockIndex >= doc.childCount) return undefined;
  const top = blockPosition(editor, target.blockIndex);
  if (target.leaf === undefined) return top;

  const leaves: number[] = [];
  doc.nodesBetween(top, top + doc.child(target.blockIndex).nodeSize, (node, pos) => {
    if (COLUMN_CONTAINERS.has(node.type.name)) return true;
    if (node.isBlock) leaves.push(pos);
    return false;
  });
  return leaves[target.leaf] ?? top;
}

/** The text of a chip as it is stored, so an issue's `raw` can find it. */
const chipRaw = (node: ProseMirrorNode): string | undefined => {
  if (node.type.name === "handlebarsExpression") return node.attrs.raw as string;
  if (node.type.name === "variable") return `{{${node.attrs.id}}}`;
  return undefined;
};

/** Where the caret goes in a text block: right after the expression the issue is about. */
export function caretForIssue(
  block: ProseMirrorNode,
  blockPos: number,
  raw: string
): number | "end" {
  if (!raw) return "end";
  let found: number | undefined;
  block.descendants((node, pos) => {
    if (found !== undefined) return false;
    const chip = chipRaw(node);
    if (
      chip !== undefined &&
      (chip === raw || chip.replace(/\s+/g, "") === raw.replace(/\s+/g, ""))
    ) {
      found = blockPos + 1 + pos + node.nodeSize;
    } else if (node.isText && node.text?.includes(raw)) {
      found = blockPos + 1 + pos + (node.text.indexOf(raw) + raw.length);
    }
    return found === undefined;
  });
  return found ?? "end";
}

/**
 * The first stretch of text in a block drawn in `color`, so a low-contrast
 * issue selects the run to recolour and the text toolbar opens on it.
 */
export function colorRunRange(
  block: ProseMirrorNode,
  blockPos: number,
  color: string
): { from: number; to: number } | undefined {
  if (!color) return undefined;
  let range: { from: number; to: number } | undefined;
  let done = false;
  block.descendants((node, pos) => {
    if (done) return false;
    if (!node.isInline) return true;
    const from = blockPos + 1 + pos;
    const colored = node.marks.some(
      (mark) => mark.type.name === "textStyle" && mark.attrs.color === color
    );
    if (colored && (!range || range.to === from)) {
      range = { from: range?.from ?? from, to: from + node.nodeSize };
    } else if (range) {
      done = true;
    }
    return false;
  });
  return range;
}

const FOCUSABLE = [
  ".ProseMirror",
  "textarea",
  "input:not([type=hidden])",
  "select",
  '[contenteditable="true"]',
  "button",
  "[tabindex]",
];

/** Focus the input inside a `data-issue-field` wrapper, a variable editor at its end. */
export function focusIssueField(wrapper: HTMLElement): boolean {
  const input = FOCUSABLE.map((selector) => wrapper.querySelector<HTMLElement>(selector)).find(
    Boolean
  );
  const target = input ?? (wrapper.matches(FOCUSABLE.join(",")) ? wrapper : null);
  if (!target) return false;
  centerInScroller(target);
  // No browser scrolling: it also moves `overflow: hidden` layout boxes.
  const editor = (target as HTMLElement & { editor?: Editor }).editor;
  if (editor && !editor.isDestroyed) editor.commands.focus("end", { scrollIntoView: false });
  else target.focus({ preventScroll: true });
  return true;
}

function centerInScroller(element: HTMLElement): void {
  const scroller = scrollParentOf(element);
  if (!scroller) return;
  const box = element.getBoundingClientRect();
  const view = scroller.getBoundingClientRect();
  if (box.top >= view.top && box.bottom <= view.bottom) return;
  const offset = box.top - view.top - (scroller.clientHeight - box.height) / 2;
  scroller.scrollTo?.({ top: scroller.scrollTop + offset, behavior: "smooth" });
}

/**
 * Sent on a field that is rendered but hidden (a collapsed CC row, say), so
 * whoever hides it can show it; the focus waits for it to become visible.
 */
export const REVEAL_ISSUE_FIELD_EVENT = "courier-reveal-issue-field";

/** The revealing editor's root, read on each try: it is null until a switched-to channel mounts. */
type RootSource = ParentNode | null | undefined | (() => ParentNode | null | undefined);

/**
 * The field's wrappers in the revealing editor's root, then those a host renders outside
 * every editor (the subject, the HTML). Never another mounted editor's own field.
 */
const fieldWrappers = (field: string, rootSource?: RootSource): HTMLElement[] => {
  const selector = `[data-issue-field="${field}"]`;
  const root = typeof rootSource === "function" ? rootSource() : rootSource;
  if (rootSource === undefined) return Array.from(document.querySelectorAll<HTMLElement>(selector));
  const own = root ? Array.from(root.querySelectorAll<HTMLElement>(selector)) : [];
  const host = Array.from(document.querySelectorAll<HTMLElement>(selector)).filter(
    (element) => !element.closest(".theme-container")
  );
  return [...own, ...host];
};

/** The visible wrapper a form or host gave this field. */
export const findIssueField = (field: string, root?: RootSource): HTMLElement | null =>
  fieldWrappers(field, root).find((element) => element.getClientRects().length > 0) ?? null;

/** How long to wait for a just-mounted editor to hold the block, in frames. */
const BLOCK_WAIT_FRAMES = 30;

/** How long to wait for a sidebar form to render the field, in frames. */
const FIELD_WAIT_FRAMES = 40;

/** Focus a field once it is rendered; a sidebar form appears a render after the selection. */
export function focusIssueFieldWhenReady(
  field: string,
  frames = FIELD_WAIT_FRAMES,
  root?: RootSource
): () => void {
  let handle = 0;
  let asked = false;
  let release = () => {};
  const attempt = (left: number) => {
    const wrapper = findIssueField(field, root);
    if (wrapper && focusIssueField(wrapper)) {
      release = holdFocus(
        () => wrapper.contains(document.activeElement),
        () => focusIssueField(wrapper)
      );
      return;
    }
    if (!wrapper && !asked) {
      const hidden = fieldWrappers(field, root)[0];
      if (hidden) {
        asked = true;
        hidden.dispatchEvent(new CustomEvent(REVEAL_ISSUE_FIELD_EVENT, { bubbles: true }));
      }
    }
    if (left > 0) handle = requestAnimationFrame(() => attempt(left - 1));
  };
  attempt(frames);
  return () => {
    cancelAnimationFrame(handle);
    release();
  };
}

/** How long a caret placed on a just-opened channel is guarded, in frames. */
const CARET_HOLD_FRAMES = 20;

/**
 * A channel just switched to finishes mounting after the reveal: it drops the
 * focus to the page or focuses its own editor. Put the focus back until the
 * user clicks or types.
 */
export function holdFocus(
  isHeld: () => boolean,
  restore: () => void,
  frames = CARET_HOLD_FRAMES
): () => void {
  let handle = 0;
  let stopped = false;
  const stop = () => {
    stopped = true;
    cancelAnimationFrame(handle);
    document.removeEventListener("pointerdown", stop, true);
    document.removeEventListener("keydown", stop, true);
  };
  const check = (left: number) => {
    if (stopped) return;
    if (!isHeld()) restore();
    if (left > 0) handle = requestAnimationFrame(() => check(left - 1));
    else stop();
  };
  document.addEventListener("pointerdown", stop, true);
  document.addEventListener("keydown", stop, true);
  handle = requestAnimationFrame(() => check(frames));
  return stop;
}

export const keepCaret = (editor: Editor, select: () => void, frames?: number): (() => void) =>
  holdFocus(() => editor.isDestroyed || editor.isFocused, select, frames);

/** Where a block lands under the top of its scroller, and how long it stays outlined. */
const REVEAL_INSET = 8;
const REVEAL_HOLD_MS = 1200;

function scrollParentOf(element: HTMLElement): HTMLElement | null {
  let node = element.parentElement;
  while (node) {
    const { overflowY } = getComputedStyle(node);
    if (overflowY === "auto" || overflowY === "scroll") return node;
    node = node.parentElement;
  }
  return null;
}

/** Scroll the top-level block into its box and outline it for a moment. */
export function flashBlock(
  editor: Editor,
  blockIndex: number,
  severity: TemplateIssue["severity"]
): void {
  const block = (editor.view.dom as HTMLElement).children[blockIndex] as HTMLElement | undefined;
  if (!block) return;
  const scroller = scrollParentOf(block);
  if (scroller) {
    const offset = block.getBoundingClientRect().top - scroller.getBoundingClientRect().top;
    if (offset < 0 || offset > scroller.clientHeight - REVEAL_INSET * 4) {
      scroller.scrollTop += offset - REVEAL_INSET;
    }
  }
  block.setAttribute("data-issue-hover", severity);
  window.setTimeout(() => block.removeAttribute("data-issue-hover"), REVEAL_HOLD_MS);
}

/**
 * Carry out a reveal on the channel on screen. Mounted by the canvas gutter,
 * which every channel draws; waits for the channel's editor when the target
 * is a block, and leaves a translation's issue to the host.
 */
export function useIssueReveal(channel: string, enabled: boolean): void {
  const request = useAtomValue(issueRevealRequestAtom);
  const setRequest = useSetAtom(issueRevealRequestAtom);
  const editor = useAtomValue(templateEditorAtom);
  const content = useAtomValue(templateEditorContentAtom);
  const setSelectedNode = useSetAtom(setSelectedNodeAtom);
  const setWhatsappButton = useSetAtom(selectedWhatsappButtonAtom);

  const pending = useRef<() => void>();
  useEffect(() => () => pending.current?.(), []);
  // The field lookup runs over later frames, when a switched-to channel's editor exists.
  const editorRef = useRef(editor);
  editorRef.current = editor;

  const reveal = useCallback(
    (issue: TemplateIssue, framesLeft = BLOCK_WAIT_FRAMES): void => {
      pending.current?.();
      pending.current = undefined;
      const target = issueTarget(issue, content);
      if (target.whatsappButton !== undefined) {
        setSelectedNode(null);
        setWhatsappButton(target.whatsappButton);
      } else if (editor && target.blockIndex !== undefined) {
        const pos = targetPosition(editor, target);
        const node = pos === undefined ? null : editor.state.doc.nodeAt(pos);
        if (pos === undefined || !node) {
          // A channel just switched to fills its editor a moment after creating it.
          if (framesLeft > 0) {
            const handle = requestAnimationFrame(() => reveal(issue, framesLeft - 1));
            pending.current = () => cancelAnimationFrame(handle);
          }
          return;
        }
        const caret =
          !target.field && CANVAS_TEXT_BLOCKS.includes(node.type.name)
            ? caretForIssue(node, pos, issue.raw)
            : "end";
        const run =
          issue.code === "low-contrast-text" ? colorRunRange(node, pos, issue.raw) : undefined;
        const select = () => {
          selectCanvasNode(editor, pos, setSelectedNode, { caret });
          if (run)
            editor.chain().setTextSelection(run).focus(undefined, { scrollIntoView: false }).run();
        };
        select();
        flashBlock(editor, target.blockIndex, issue.severity);
        if (!target.field) pending.current = keepCaret(editor, select);
      }
      if (target.field) {
        const root = () => {
          const current = editorRef.current;
          return current && !current.isDestroyed
            ? current.view.dom.closest(".theme-container")
            : null;
        };
        pending.current = focusIssueFieldWhenReady(target.field, undefined, root);
      }
    },
    [content, editor, setSelectedNode, setWhatsappButton]
  );

  useEffect(() => {
    if (!request || request.issue.channel !== channel) return;
    const target = issueTarget(request.issue, content);
    const onCanvas = target.blockIndex !== undefined || target.whatsappButton !== undefined;
    // Read-only and code mode have no canvas to select on, but a host field
    // (the subject, the code-mode HTML) is still there to focus.
    if (request.issue.locale || (!enabled && onCanvas)) {
      setRequest(null);
      return;
    }
    const needsEditor = target.blockIndex !== undefined && target.whatsappButton === undefined;
    // A channel just switched to has no editor yet; this runs again once it does.
    if (needsEditor && (!editor || editor.isDestroyed || !editor.view.dom.isConnected)) return;
    setRequest(null);
    reveal(request.issue);
  }, [channel, content, editor, enabled, request, reveal, setRequest]);
}
