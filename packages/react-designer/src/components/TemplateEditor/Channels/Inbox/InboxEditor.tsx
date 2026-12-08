import { BubbleTextMenu } from "@/components/ui/TextMenu/BubbleTextMenu";
import { cn } from "@/lib/utils";
import { EditorProvider } from "@tiptap/react";
import type { Editor } from "@tiptap/core";
import { useCallback } from "react";
import { ExpandIcon, InboxIcon, MoreMenuIcon } from "../../../ui-kit/Icon";
import type { InboxRenderProps } from "./Inbox";
import { InboxConfig, InboxEditorContent, defaultInboxContent } from "./Inbox";
import { ReadOnlyEditorContent } from "../../ReadOnlyEditorContent";
import { type VariableViewMode } from "../../store";
import { VariableViewModeSync } from "../../VariableViewModeSync";
import { setVariableViewMode } from "@/components/extensions/Variable";

export interface InboxEditorProps extends InboxRenderProps {
  readOnly?: boolean;
  variableViewMode?: VariableViewMode;
  /** `large` is the design-size Inbox (600px), as the phone frames have. */
  size?: "default" | "large";
}

// The Inbox header's filter glyph (three bars, shortest last).
const FilterIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      d="M3 6h18M6 12h12M10 18h4"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
    />
  </svg>
);

export const InboxEditor = ({
  content,
  extensions,
  editable,
  autofocus,
  onUpdate,
  readOnly = false,
  variableViewMode = "show-variables",
  size = "default",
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
      {large ? (
        <div className="courier-flex courier-shrink-0 courier-items-center courier-justify-between courier-px-8 courier-py-6 courier-text-muted-foreground">
          <span className="courier-text-[30px] courier-leading-10 courier-font-medium courier-tracking-[-0.8px]">
            In-App
          </span>
          <div className="courier-flex courier-items-center courier-gap-5">
            <FilterIcon />
            <ExpandIcon color="currentColor" width={21} height={21} viewBox="0 0 16 16" />
            <MoreMenuIcon width={21} height={24} viewBox="0 0 14 16" />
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
