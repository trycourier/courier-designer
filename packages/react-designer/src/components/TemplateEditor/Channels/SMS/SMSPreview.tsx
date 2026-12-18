import type { ElementalNode } from "@/types/elemental.types";
import { useMemo } from "react";
import type { IPhoneFrameSize } from "../../IPhoneFrame";
import { noop, PreviewCanvas, usePreviewContent, usePreviewExtensions } from "../readOnlyPreview";
import { SMSEditor } from "./SMSEditor";

export interface SMSPreviewProps {
  /** The message as sent. Shown as-is: line breaks kept, no markdown or variables parsed. */
  text: string;
  /** Phone size, as the editor takes it; `large` is the design-size phone. */
  size?: IPhoneFrameSize;
  /** The host's colour scheme, as the editor takes it. */
  colorScheme?: "light" | "dark";
  className?: string;
}

/** An SMS drawn read-only in the editor's phone and bubble, from its final text alone. */
export const SMSPreview = ({ text, size = "default", colorScheme, className }: SMSPreviewProps) => {
  const extensions = usePreviewExtensions("plain-text");
  // A string run rather than `content`, which would read `*` and `_` in a URL as markdown.
  const elements = useMemo(() => {
    const body: ElementalNode = { type: "text", elements: [{ type: "string", content: text }] };
    return [body];
  }, [text]);
  const content = usePreviewContent("sms", elements, extensions);

  return (
    <PreviewCanvas colorScheme={colorScheme} className={className}>
      <SMSEditor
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
