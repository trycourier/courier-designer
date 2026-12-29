import type { Node } from "@tiptap/pm/model";
import type { Selection } from "@tiptap/pm/state";

/**
 * The text block that is selected when the caret is at `selection`: the list or
 * quote around it, else its paragraph or heading.
 */
export const blockWithCaret = ({ $head }: Selection): Node | null => {
  let text: Node | null = null;
  let quote: Node | null = null;
  for (let depth = $head.depth; depth > 0; depth--) {
    const node = $head.node(depth);
    if (node.type.name === "list") return node;
    if (node.type.name === "blockquote") quote ??= node;
    if (node.type.name === "paragraph" || node.type.name === "heading") text ??= node;
  }
  return quote ?? text;
};
