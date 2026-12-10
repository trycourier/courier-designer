import { cn } from "@/lib";
import { type NodeViewProps } from "@tiptap/react";
import createDOMPurify from "dompurify";
import { useAtomValue, useSetAtom } from "jotai";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  availableVariablesAtom,
  variableValidationAtom,
  variableValuesAtom,
  type VariableViewMode,
} from "../../TemplateEditor/store";
import { getFlattenedVariables } from "../../utils/getFlattenedVariables";
import { SortableItemWrapper } from "../../ui/SortableItemWrapper";
import { setSelectedNodeAtom } from "../../ui/TextMenu/store";
import { safeGetNodeAtPos } from "../../utils";
import { renderVariablesInHtmlString } from "../../utils/htmlBlockVariables";
import { getVariableViewMode } from "../Variable/variable-storage.utils";
import type { HTMLProps } from "./HTML.types";

// Own instance, so the hook never reaches a host's DOMPurify. Unsupported (no DOM) on the server.
const purify = createDOMPurify();
// Same hook as the backend renderer, so CSS wrapped in `<!-- -->` survives here as it does in the send.
if (purify.isSupported) {
  purify.addHook("uponSanitizeElement", (node, { tagName }) => {
    if (tagName === "style" && (node as Element).namespaceURI === "http://www.w3.org/1999/xhtml") {
      node.textContent = node.textContent?.replace(/<!--|-->/g, "") ?? "";
    }
  });
}

export const HTMLComponent: React.FC<
  HTMLProps & {
    nodeKey?: string;
    selected?: boolean;
    updateAttributes?: (attrs: Partial<HTMLProps>) => void;
    variableViewMode?: VariableViewMode;
  }
> = ({ code, variableViewMode = "show-variables" }) => {
  const variableValues = useAtomValue(variableValuesAtom);
  // An HTML block's chips are string markup, so they cannot read the host's
  // validator the way the React chip does. Passing it in is what stops the
  // gutter counting a warning this block refuses to show.
  const variableValidation = useAtomValue(variableValidationAtom);
  const availableVariables = useAtomValue(availableVariablesAtom);
  const hasCode = code && code.trim() && code !== "<!-- Add your HTML code here -->";

  const validation = useMemo(
    () => ({
      availableVariables: availableVariables ? getFlattenedVariables(availableVariables) : [],
      variableValidation: variableValidation ?? undefined,
    }),
    [availableVariables, variableValidation]
  );

  const renderedCode = useMemo(
    () =>
      // Without a DOM (server render) DOMPurify returns its input unchanged, so draw nothing.
      hasCode && purify.isSupported
        ? // The canvas is the host page's own document, so authored markup must not run in it.
          // FORCE_BODY keeps a leading <style> (or a full document's head styles) on the canvas.
          purify.sanitize(
            renderVariablesInHtmlString(code, variableValues, variableViewMode, validation),
            { FORCE_BODY: true }
          )
        : "",
    [hasCode, code, variableValues, variableViewMode, validation]
  );

  return (
    <div className="courier-w-full node-element">
      <div
        className="courier-html-code courier-py-1.5"
        // Links and forms in the block must not navigate or post from the host page; a click still selects the block.
        onClick={(event) => {
          if ((event.target as Element).closest("a, area")) event.preventDefault();
        }}
        onSubmit={(event) => event.preventDefault()}
        dangerouslySetInnerHTML={hasCode ? { __html: renderedCode } : { __html: "&#160;" }}
      />
    </div>
  );
};

export const HTMLComponentNode = (props: NodeViewProps) => {
  const setSelectedNode = useSetAtom(setSelectedNodeAtom);
  const { editor } = props;

  const [variableViewMode, setVariableViewMode] = useState<VariableViewMode>(() =>
    getVariableViewMode(editor)
  );

  // The view-mode toggle lives in editor storage and only announces itself
  // through this transaction meta, same as VariableView.
  useEffect(() => {
    const handleTransaction = ({
      transaction,
    }: {
      transaction: { getMeta: (key: string) => boolean | undefined };
    }) => {
      if (transaction.getMeta("variableViewModeChanged")) {
        setVariableViewMode(getVariableViewMode(editor));
      }
    };

    editor.on("transaction", handleTransaction);
    return () => {
      editor.off("transaction", handleTransaction);
    };
  }, [editor]);

  const handleSelect = useCallback(() => {
    if (!props.editor.isEditable) {
      return;
    }

    const node = safeGetNodeAtPos(props);
    if (node) {
      props.editor.commands.blur();
      const nodeId = node.attrs.id;
      props.editor.state.doc.descendants((currentNode) => {
        if (currentNode.type.name === "customCode" && currentNode.attrs.id === nodeId) {
          setSelectedNode(currentNode);
          return false;
        }
        return true;
      });
    }
  }, [props, setSelectedNode]);

  const code = props.node.attrs.code;
  const isEmpty = !code || code.trim() === "" || code === "<!-- Add your HTML code here -->";

  return (
    <SortableItemWrapper
      id={props.node.attrs.id}
      className={cn(props.node.attrs.isSelected && "selected-element", isEmpty && "is-empty")}
      onClick={handleSelect}
      editor={props.editor}
      data-node-type="customCode"
    >
      <HTMLComponent
        {...(props.node.attrs as HTMLProps)}
        updateAttributes={props.updateAttributes}
        variableViewMode={variableViewMode}
      />
    </SortableItemWrapper>
  );
};
