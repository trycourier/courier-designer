import type { ElementalNode } from "@/types/elemental.types";
import { useMemo } from "react";
import { noop, PreviewCanvas, usePreviewContent, usePreviewExtensions } from "../readOnlyPreview";
import { getTextMenuConfigForMSTeamsNode } from "./MSTeams";
import { MSTeamsEditor } from "./MSTeamsEditor";
import { MSTeamsCardTextOnly } from "./msteamsCardTextOnly";
import type { MSTeamsFormat } from "./msteamsFormat";

export interface MSTeamsPreviewProps {
  /**
   * The `msteams` channel's elements, values already filled in. Drawn: `text` (a `content`
   * string reads `**bold**`, `*italic*`/`_italic_` and `[label](url)`; an `elements` array
   * takes `string`/`link` runs with `bold`, `italic`), headings via `text_style` "h1"–"h3",
   * `quote`, `list`, `image`, `divider` and `action` (a button with `href`, in the card's
   * button row). Underline and strikethrough are dropped, as Teams shows neither; `meta` is
   * not drawn. As in the editor, an Adaptive card turns headings and quotes into plain text
   * and drops images and dividers.
   */
  elements: ElementalNode[];
  /** How Teams received the post; defaults to `"text"`. */
  format?: MSTeamsFormat;
  /** The host's colour scheme, as the editor takes it. */
  colorScheme?: "light" | "dark";
  className?: string;
}

const TEXT_MARKS = { underline: "disabled", strike: "disabled" } as const;

/** A Teams post drawn read-only on the editor's canvas and card, from its Elemental alone. */
export const MSTeamsPreview = ({
  elements,
  format = "text",
  colorScheme,
  className,
}: MSTeamsPreviewProps) => {
  const extra = useMemo(
    () => [MSTeamsCardTextOnly.configure({ enabled: format === "adaptive_card" })],
    [format]
  );
  const extensions = usePreviewExtensions(TEXT_MARKS, extra);
  const content = usePreviewContent("msteams", elements, extensions);
  const textMenuConfig = useMemo(
    () => getTextMenuConfigForMSTeamsNode("paragraph", false, format),
    [format]
  );

  return (
    <PreviewCanvas colorScheme={colorScheme} className={className}>
      <MSTeamsEditor
        // The card's text-only rule is fixed when the editor is made, so a new format remakes it.
        key={format}
        content={content}
        extensions={extensions}
        editable={false}
        autofocus={false}
        onUpdate={noop}
        items={{ Sidebar: [], Editor: [] }}
        selectedNode={null}
        msteamsEditor={null}
        textMenuConfig={textMenuConfig}
        format={format}
        readOnly
      />
    </PreviewCanvas>
  );
};
