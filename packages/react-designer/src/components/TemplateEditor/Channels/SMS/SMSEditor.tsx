import { BubbleTextMenu } from "@/components/ui/TextMenu/BubbleTextMenu";
import { cn } from "@/lib/utils";
import { EditorProvider, useCurrentEditor } from "@tiptap/react";
import type { Editor } from "@tiptap/core";
import type { HTMLAttributes } from "react";
import { useCallback, useEffect, useState } from "react";
import { IPhoneFrame, type IPhoneFrameSize } from "../../IPhoneFrame";
import { ReadOnlyEditorContent } from "../../ReadOnlyEditorContent";
import type { SMSRenderProps } from "./SMS";
import { SMSConfig, SMSEditorContent, defaultSMSContent } from "./SMS";
import { type VariableViewMode } from "../../store";
import { VariableViewModeSync } from "../../VariableViewModeSync";
import { setVariableViewMode } from "@/components/extensions/Variable";

export interface SMSEditorProps
  extends SMSRenderProps,
    Omit<HTMLAttributes<HTMLDivElement>, "content"> {
  readOnly?: boolean;
  variableViewMode?: VariableViewMode;
  /** Phone size; `large` is the design-size phone. */
  size?: IPhoneFrameSize;
}

/** Characters in the message as written (variables count as `{{name}}`). */
const SMSCharacterCount = () => {
  const { editor } = useCurrentEditor();
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (!editor) return undefined;
    // "transaction", not "update": read-only content arrives via setContent,
    // which doesn't emit an update.
    const measure = () => setCount(editor.getText({ blockSeparator: "\n" }).length);
    measure();
    editor.on("transaction", measure);
    return () => {
      editor.off("transaction", measure);
    };
  }, [editor]);
  return (
    <p className="courier-sms-character-count">
      {count} {count === 1 ? "character" : "characters"}
    </p>
  );
};

export const SMSEditor = ({
  content,
  extensions,
  editable,
  autofocus,
  onUpdate,
  className,
  readOnly = false,
  variableViewMode = "show-variables",
  size = "default",
}: SMSEditorProps) => {
  const defaultContent = content || { type: "doc", content: [{ type: "paragraph" }] };

  const editModeProps = readOnly
    ? { editable: false, autofocus: false }
    : {
        editable,
        autofocus,
        onUpdate,
      };

  const handleCreate = useCallback(
    ({ editor }: { editor: Editor }) => {
      setVariableViewMode(editor, variableViewMode);
    },
    [variableViewMode]
  );

  return (
    <IPhoneFrame size={size}>
      <EditorProvider
        content={defaultContent}
        extensions={extensions}
        {...editModeProps}
        onCreate={handleCreate}
        // The editor itself is the bubble, so the count sits below it.
        editorContainerProps={{ className: cn("courier-sms-editor", className) }}
        data-testid="editor-provider"
        immediatelyRender={false}
      >
        <VariableViewModeSync variableViewMode={variableViewMode} />
        {readOnly ? (
          <ReadOnlyEditorContent value={defaultContent} defaultValue={defaultSMSContent} />
        ) : (
          <>
            <SMSEditorContent value={defaultContent} />
            <BubbleTextMenu config={SMSConfig} />
          </>
        )}
        <SMSCharacterCount />
      </EditorProvider>
    </IPhoneFrame>
  );
};
