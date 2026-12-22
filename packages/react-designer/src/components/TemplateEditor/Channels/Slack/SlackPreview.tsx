import type { ElementalNode } from "@/types/elemental.types";
import { useMemo } from "react";
import { noop, PreviewCanvas, usePreviewContent, usePreviewExtensions } from "../readOnlyPreview";
import { getTextMenuConfigForSlackNode } from "./Slack";
import { SlackEditor } from "./SlackEditor";

export interface SlackPreviewProps {
  /**
   * The `slack` channel's elements, values already filled in. Drawn: `text` (a `content`
   * string reads `**bold**`, `*italic*`/`_italic_`, `~strike~` and `[label](url)`; an
   * `elements` array takes `string`/`link` runs with `bold`, `italic`, `strikethrough`),
   * headings via `text_style` "h1"–"h3", `quote`, `list`, `image`, `divider` and `action`
   * (a button with `href`). Underline is dropped, as Slack has none; `meta` is not drawn.
   */
  elements: ElementalNode[];
  /** The host's colour scheme, as the editor takes it. */
  colorScheme?: "light" | "dark";
  className?: string;
}

const TEXT_MARKS = { underline: "disabled" } as const;

/** A Slack message drawn read-only on the editor's canvas and card, from its Elemental alone. */
export const SlackPreview = ({ elements, colorScheme, className }: SlackPreviewProps) => {
  const extensions = usePreviewExtensions(TEXT_MARKS);
  const content = usePreviewContent("slack", elements, extensions);
  const textMenuConfig = useMemo(() => getTextMenuConfigForSlackNode("paragraph"), []);

  return (
    <PreviewCanvas colorScheme={colorScheme} className={className}>
      <SlackEditor
        content={content}
        extensions={extensions}
        editable={false}
        autofocus={false}
        onUpdate={noop}
        items={{ Sidebar: [], Editor: [] }}
        selectedNode={null}
        slackEditor={null}
        textMenuConfig={textMenuConfig}
        readOnly
      />
    </PreviewCanvas>
  );
};
