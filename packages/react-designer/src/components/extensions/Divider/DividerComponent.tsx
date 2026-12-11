import { cn } from "@/lib";
import { type NodeViewProps } from "@tiptap/react";
import { useSetAtom } from "jotai";
import React, { useCallback } from "react";
import { SortableItemWrapper } from "../../ui/SortableItemWrapper";
import { setSelectedNodeAtom } from "../../ui/TextMenu/store";
import type { DividerProps } from "./Divider.types";
import { safeGetNodeAtPos, safeGetPos } from "../../utils";
import { selectWholeBlock } from "../../ui/SortableItemWrapper/blockActions";
import { useBrandColorResolver } from "@/lib/utils/brandColors";

export const DividerComponent: React.FC<
  DividerProps & {
    nodeKey?: string;
    selected?: boolean;
    draggable?: boolean;
  }
> = ({ padding, color, size, radius, variant = "divider" }) => {
  const resolveColor = useBrandColorResolver();
  return (
    <div className="courier-w-full node-element courier-flex c--block c--block-divider">
      <hr
        style={{
          marginTop: `${padding}px`,
          marginBottom: `${padding}px`,
          backgroundColor: variant === "spacer" ? "transparent" : resolveColor(color),
          height: `${size}px`,
          borderRadius: `${radius}px`,
          border: "none",
          width: "100%",
        }}
        data-variant={variant}
      />
    </div>
  );
};

export const DividerComponentNode = (props: NodeViewProps) => {
  const setSelectedNode = useSetAtom(setSelectedNodeAtom);

  const handleSelect = useCallback(() => {
    if (!props.editor.isEditable) {
      return;
    }

    const node = safeGetNodeAtPos(props);
    if (node) {
      // Held as the editor's node selection, with focus, so Backspace, Delete
      // and undo work on it from the keyboard.
      selectWholeBlock(props.editor, safeGetPos(props.getPos));
      setSelectedNode(node);
    }
  }, [props, setSelectedNode]);

  return (
    <SortableItemWrapper
      id={props.node.attrs.id}
      className={cn(props.node.attrs.isSelected && "selected-element")}
      onClick={handleSelect}
      editor={props.editor}
    >
      <DividerComponent {...(props.node.attrs as DividerProps)} />
    </SortableItemWrapper>
  );
};
