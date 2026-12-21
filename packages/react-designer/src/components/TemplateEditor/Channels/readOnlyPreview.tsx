import { ThemeProvider } from "@/components/ui-kit";
import { ExtensionKit, type ExtensionKitOptions } from "@/components/extensions/extension-kit";
import { selectedNodeAtom } from "@/components/ui/TextMenu/store";
import { convertElementalToTiptap } from "@/lib/utils";
import type { ElementalNode } from "@/types/elemental.types";
import { getSchema, type AnyExtension } from "@tiptap/core";
import type { TiptapDoc, TiptapNode } from "@/types/tiptap.types";
import { useSetAtom } from "jotai";
import { useMemo, type ReactNode } from "react";
import { ChannelRootContainer } from "../Layout";

export const noop = () => undefined;

const NO_EXTENSIONS: AnyExtension[] = [];

/** The editor's extensions for a read-only preview, with clicks ignored. Pass stable `textMarks` and `extra`. */
export const usePreviewExtensions = (
  textMarks: ExtensionKitOptions["textMarks"],
  extra: AnyExtension[] = NO_EXTENSIONS
): AnyExtension[] => {
  const setSelectedNode = useSetAtom(selectedNodeAtom);
  return useMemo(
    () => [
      ...ExtensionKit({ setSelectedNode, shouldHandleClick: () => false, textMarks }),
      ...extra,
    ],
    [setSelectedNode, textMarks, extra]
  );
};

// Values are final, so `{{…}}` in them is text, not a variable to draw as a chip. And
// Tiptap replaces a whole document with an empty one when any mark is unknown to the
// schema, so a run the channel can't format (underline on Slack) would blank the preview.
const toPreviewNode = (node: TiptapNode, marks: Set<string>): TiptapNode => {
  const known = node.marks?.filter((mark) => marks.has(mark.type));
  const literal =
    node.type === "variable"
      ? `{{${node.attrs?.id ?? ""}}}`
      : node.type === "handlebarsExpression"
        ? String(node.attrs?.raw ?? "")
        : null;
  if (literal !== null) {
    return { type: "text", text: literal, ...(known && known.length > 0 ? { marks: known } : {}) };
  }
  return {
    ...node,
    ...(known && { marks: known }),
    ...(node.content && { content: node.content.map((child) => toPreviewNode(child, marks)) }),
  };
};

/** One channel's final elements as the editor's document, drawn literally. */
export const usePreviewContent = (
  channel: string,
  elements: ElementalNode[],
  extensions: AnyExtension[]
): TiptapDoc =>
  useMemo(() => {
    const doc = convertElementalToTiptap(
      { version: "2022-01-01", elements: [{ type: "channel", channel, elements }] },
      { channel }
    );
    const marks = new Set(Object.keys(getSchema(extensions).marks));
    return { ...doc, content: doc.content.map((node) => toPreviewNode(node, marks)) };
  }, [channel, elements, extensions]);

/**
 * The read-only canvas the designer mounts a channel's editor on. Not the built-in
 * layouts' `.courier-editor-container`: its dark text colour beats Slack's own.
 */
export const PreviewCanvas = ({
  colorScheme,
  className,
  children,
}: {
  colorScheme?: "light" | "dark";
  className?: string;
  children: ReactNode;
}) => (
  <ThemeProvider colorScheme={colorScheme} className={className}>
    <ChannelRootContainer readOnly>
      <div className="courier-relative courier-flex courier-flex-1 courier-flex-col courier-items-center">
        {children}
      </div>
    </ChannelRootContainer>
  </ThemeProvider>
);
