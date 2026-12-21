import type { ElementalNode } from "@/types/elemental.types";
import { useMemo } from "react";
import type { IPhoneFrameSize } from "../../IPhoneFrame";
import { noop, PreviewCanvas, usePreviewContent, usePreviewExtensions } from "../readOnlyPreview";
import { PushEditor } from "./PushEditor";

export interface PushPreviewProps {
  /** The notification title as sent; omitted, the card shows the body alone. */
  title?: string;
  /** The notification body as sent. Shown as-is: line breaks kept, no markdown or variables parsed. */
  body?: string;
  /** Phone size, as the editor takes it; `large` is the design-size phone. */
  size?: IPhoneFrameSize;
  /** The host's colour scheme, as the editor takes it. */
  colorScheme?: "light" | "dark";
  className?: string;
}

const run = (content: string) => [{ type: "string", content }];

/** A push notification drawn read-only on the editor's lock screen, from its final title and body. */
export const PushPreview = ({
  title,
  body,
  size = "default",
  colorScheme,
  className,
}: PushPreviewProps) => {
  const extensions = usePreviewExtensions("plain-text");
  // The editor draws the title as an h2 block above the body.
  const elements = useMemo(
    () =>
      [
        title ? { type: "text", text_style: "h2", elements: run(title) } : null,
        body ? { type: "text", elements: run(body) } : null,
      ].filter(Boolean) as ElementalNode[],
    [title, body]
  );
  const content = usePreviewContent("push", elements, extensions);

  return (
    <PreviewCanvas colorScheme={colorScheme} className={className}>
      <PushEditor
        content={content}
        extensions={extensions}
        editable={false}
        autofocus={false}
        onUpdate={noop}
        size={size}
        readOnly
      />
    </PreviewCanvas>
  );
};
