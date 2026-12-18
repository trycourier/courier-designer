import { BubbleTextMenu } from "@/components/ui/TextMenu/BubbleTextMenu";
import { cn, convertTiptapToElemental, type TiptapDoc } from "@/lib/utils";
import { EditorProvider } from "@tiptap/react";
import type { Editor } from "@tiptap/core";
import { useCallback } from "react";
import { InboxIcon, MoreMenuIcon } from "../../../ui-kit/Icon";
// From the module rather than the barrel, as Inbox.tsx does: the helper is pure.
import { extractPlainTextFromNode } from "@/lib/utils/getTitle/preserveStorageFormat";
import type { ElementalNode } from "@/types/elemental.types";
import type { InboxRenderProps } from "./Inbox";
import { InboxConfig, InboxEditorContent, defaultInboxContent } from "./Inbox";
import { ReadOnlyEditorContent } from "../../ReadOnlyEditorContent";
import { type VariableViewMode } from "../../store";
import { VariableViewModeSync } from "../../VariableViewModeSync";
import { setVariableViewMode } from "@/components/extensions/Variable";

/** The message the In-App channel sends for the content on the canvas. */
export interface InboxPreviewMessage {
  title: string;
  body: string;
  actions: { content: string; href: string }[];
}

export interface InboxEditorProps extends InboxRenderProps {
  readOnly?: boolean;
  variableViewMode?: VariableViewMode;
  /** `large` is the design-size Inbox (600px), as the phone frames have. */
  size?: "default" | "large";
  /**
   * Read-only only: renders the message in place of the built-in preview, so a host can
   * show it in its real Inbox component. Editing always uses the canvas.
   */
  renderPreview?: (message: InboxPreviewMessage) => React.ReactNode;
}

export const toInboxPreviewMessage = (content: TiptapDoc): InboxPreviewMessage => {
  const elements = convertTiptapToElemental(content) ?? [];
  const texts = elements.filter((el) => el.type === "text");
  const text = (el: ElementalNode | undefined, markdown = false) =>
    el ? extractPlainTextFromNode(el, { flagsAsMarkdown: markdown }).trim() : "";
  return {
    title: text(texts[0]),
    body: text(texts[1], true),
    actions: elements.flatMap((el) =>
      el.type === "action" ? [{ content: el.content ?? "", href: el.href ?? "" }] : []
    ),
  };
};

export const InboxEditor = ({
  content,
  extensions,
  editable,
  autofocus,
  onUpdate,
  readOnly = false,
  variableViewMode = "show-variables",
  size = "default",
  renderPreview,
}: InboxEditorProps) => {
  const handleCreate = useCallback(
    ({ editor }: { editor: Editor }) => {
      setVariableViewMode(editor, variableViewMode);
    },
    [variableViewMode]
  );

  if (!content) {
    return null;
  }

  const editModeProps = readOnly
    ? { editable: false, autofocus: false }
    : {
        editable,
        autofocus,
        onUpdate,
      };

  const large = size === "large";
  const hostPreview = readOnly && renderPreview;

  return (
    <div
      // The bezel is the visible edge of this canvas: the ProseMirror inside it
      // ends well short of it, and a pill measured from there landed ON the
      // frame. Slack and MSTeams tag their own cards the same way.
      data-issue-gutter-edge=""
      className={
        large
          ? "courier-inbox-large courier-flex courier-flex-col courier-w-[600px] courier-h-[1282px] courier-shrink-0 courier-overflow-hidden courier-border-2 courier-border-solid courier-border-border courier-rounded-[48px] courier-bg-background"
          : "courier-py-2 courier-border courier-border-border courier-w-[360px] courier-h-[500px] courier-rounded-[40px] courier-rounded-b-none courier-bg-background"
      }
      style={
        large
          ? undefined
          : {
              maskImage: "linear-gradient(180deg, #000 80%, transparent)",
              WebkitMaskImage: "linear-gradient(180deg, #000 80%, transparent)",
            }
      }
    >
      {hostPreview ? (
        renderPreview(toInboxPreviewMessage(content))
      ) : large ? (
        <div className="courier-flex courier-shrink-0 courier-items-center courier-justify-between courier-px-8 courier-py-6 courier-text-muted-foreground">
          <span className="courier-text-[30px] courier-leading-10 courier-font-medium courier-tracking-[-0.8px]">
            In-App
          </span>
          <MoreMenuIcon width={21} height={24} viewBox="0 0 14 16" />
        </div>
      ) : (
        <div className="courier-my-3 courier-mx-5 courier-flex courier-items-center courier-gap-2 courier-justify-between courier-text-muted-foreground">
          <div className="courier-flex courier-items-center courier-gap-3">
            <InboxIcon />
            <span className="courier-text-xl courier-font-medium courier-tracking-[-0.2px]">
              In-App
            </span>
          </div>

          <div className="courier-flex courier-items-center courier-gap-4">
            <MoreMenuIcon />
          </div>
        </div>
      )}
      {!hostPreview && (
        <EditorProvider
          content={content}
          extensions={extensions}
          {...editModeProps}
          onCreate={handleCreate}
          editorContainerProps={{
            className: cn("courier-inbox-editor"),
          }}
          immediatelyRender={false}
        >
          <VariableViewModeSync variableViewMode={variableViewMode} />
          {readOnly ? (
            <ReadOnlyEditorContent value={content} defaultValue={defaultInboxContent} />
          ) : (
            <>
              <InboxEditorContent value={content} />
              <BubbleTextMenu config={InboxConfig} />
            </>
          )}
        </EditorProvider>
      )}
    </div>
  );
};
