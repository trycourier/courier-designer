import { BubbleTextMenu } from "@/components/ui/TextMenu/BubbleTextMenu";
import { cn, convertTiptapToElemental, type TiptapDoc } from "@/lib/utils";
import { EditorProvider } from "@tiptap/react";
import type { Editor } from "@tiptap/core";
import { useCallback } from "react";
import { InboxIcon, InboxTrayIcon, MoreMenuIcon } from "../../../ui-kit/Icon";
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
  actions: { content: string; href: string; style?: string }[];
}

export interface InboxEditorProps extends InboxRenderProps {
  readOnly?: boolean;
  variableViewMode?: VariableViewMode;
  /** `large` is the design-size canvas: the 400px panel the Inbox draws. */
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
      el.type === "action"
        ? [{ content: el.content ?? "", href: el.href ?? "", ...(el.style && { style: el.style }) }]
        : []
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

  // The host draws the real Inbox and its own frame; a bezel around it would double up.
  if (hostPreview) {
    return (
      <div
        data-issue-gutter-edge=""
        // Full width so a host frame can size itself to the pane; narrower content stays centred.
        className="courier-inbox-host courier-flex courier-w-full courier-justify-center"
      >
        {renderPreview(toInboxPreviewMessage(content))}
      </div>
    );
  }

  return (
    <div
      // The frame is the visible edge of this canvas: the ProseMirror inside it
      // ends well short of it, and a pill measured from there landed ON the
      // frame. Slack and MSTeams tag their own cards the same way.
      data-issue-gutter-edge=""
      className={
        large
          ? "courier-inbox-panel courier-flex courier-flex-col courier-w-[400px] courier-shrink-0 courier-overflow-hidden courier-rounded-[8px] courier-border courier-border-solid"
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
      {large ? (
        // The Inbox's own header, as the host's preview titles it: one feed, so no feed chevron.
        <div className="courier-inbox-panel-header courier-flex courier-h-14 courier-shrink-0 courier-items-center courier-px-3">
          <div className="courier-flex courier-items-center courier-gap-2 courier-p-1">
            <InboxTrayIcon color="currentColor" />
            <span className="courier-text-base courier-leading-6 courier-font-medium">In-App</span>
            <span className="courier-inbox-panel-badge">1</span>
          </div>
          <div className="courier-flex-1" />
          <div className="courier-flex courier-h-8 courier-w-8 courier-items-center courier-justify-center">
            <MoreMenuIcon />
          </div>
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
    </div>
  );
};
