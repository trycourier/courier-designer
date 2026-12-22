import { cn } from "@/lib/utils";
import type { NodeViewProps } from "@tiptap/react";
import { NodeViewWrapper } from "@tiptap/react";
import React, { forwardRef, useEffect, useState } from "react";

function useMountStatus() {
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    const timeout = setTimeout(() => setIsMounted(true), 500);
    return () => clearTimeout(timeout);
  }, []);

  return isMounted;
}

interface SortablePlaceholderProps {
  children: React.ReactNode;
  id: string;
  className?: string;
  dragOverlay?: boolean;
  fadeIn?: boolean;
}

const SortablePlaceholder = forwardRef<HTMLDivElement, SortablePlaceholderProps>(
  ({ children, className, dragOverlay, id }, ref) => {
    useEffect(() => {
      if (!dragOverlay) {
        return;
      }
      document.body.style.cursor = "grabbing";
      return () => {
        document.body.style.cursor = "";
      };
    }, [dragOverlay]);

    return (
      <NodeViewWrapper
        ref={ref}
        data-cypress="draggable-item"
        data-node-view-wrapper
        data-id={id}
        data-placeholder="true"
        className={cn("courier-flex courier-items-start courier-gap-2 courier-pl-6", className)}
      >
        {children}
      </NodeViewWrapper>
    );
  }
);

const getPlaceholderLabel = (type: string) => {
  switch (type) {
    case "text":
      return "Text";
    case "heading":
      return "Heading";
    case "spacer":
      return "Spacer";
    case "divider":
      return "Divider";
    case "button":
      return "Button";
    case "image":
      return "Image";
    case "list":
      return "List";
    case "customCode":
      return "HTML";
    case "jsonnet":
      return "Jsonnet";
    case "column":
      return "Column layout";
    default:
      return type;
  }
};

export const DragPlaceholderComponent: React.FC<NodeViewProps> = ({ node }) => {
  const type = node.attrs.type;
  const id = node.attrs.id;

  const mounted = useMountStatus();

  return (
    <SortablePlaceholder id={id} fadeIn={!mounted}>
      <div className="courier-drop-slot" aria-label={getPlaceholderLabel(type)}>
        Release here
      </div>
    </SortablePlaceholder>
  );
};
