import type { ExtensionKitOptions } from "@/components/extensions/extension-kit";
import type { ElementalNode } from "@/types/elemental.types";
import { useMemo } from "react";
import { noop, PreviewCanvas, usePreviewContent, usePreviewExtensions } from "../readOnlyPreview";
import type { IPhoneFrameSize } from "../../IPhoneFrame";
import { WhatsappConfig } from "./Whatsapp";
import { WhatsappEditor } from "./WhatsappEditor";
import { WhatsappFlatLists, WhatsappHeaderFirst } from "./whatsappExtensions";
import { getWhatsappActions, getWhatsappHeader, toEditorElements } from "./whatsappContent";

export interface WhatsappPreviewProps {
  /**
   * The `whatsapp` channel's elements, values already filled in. Drawn: `meta` (`title` as
   * the header line, or `image` as the header image), `text` as the body, and `action`
   * buttons under the bubble.
   */
  elements: ElementalNode[];
  /** The host's colour scheme, as the editor takes it. */
  colorScheme?: "light" | "dark";
  /** Phone size, as the editor takes it; `large` is the design-size phone. */
  size?: IPhoneFrameSize;
  className?: string;
}

// Module-level, so the preview extensions stay stable across renders.
const TEXT_MARKS: ExtensionKitOptions["textMarks"] = { underline: "disabled" };
const EXTRA = [WhatsappHeaderFirst, WhatsappFlatLists];

/** A WhatsApp message drawn read-only in the editor's phone, from its Elemental alone. */
export const WhatsappPreview = ({
  elements,
  colorScheme,
  size = "default",
  className,
}: WhatsappPreviewProps) => {
  const extensions = usePreviewExtensions(TEXT_MARKS, EXTRA);
  const { header, actions, editorElements } = useMemo(() => {
    const source = { elements: [{ type: "channel" as const, channel: "whatsapp", elements }] };
    const header = getWhatsappHeader(source);
    return {
      header,
      actions: getWhatsappActions(source),
      editorElements: toEditorElements(elements, header),
    };
  }, [elements]);
  const content = usePreviewContent("whatsapp", editorElements, extensions);

  return (
    <PreviewCanvas colorScheme={colorScheme} className={className}>
      <WhatsappEditor
        content={content}
        header={header}
        actions={actions}
        extensions={extensions}
        items={{ Sidebar: [], Editor: [] }}
        textMenuConfig={WhatsappConfig}
        selectedNode={null}
        whatsappEditor={null}
        editable={false}
        autofocus={false}
        onUpdate={noop}
        size={size}
        readOnly
      />
    </PreviewCanvas>
  );
};
