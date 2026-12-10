import { Divider } from "@/components/ui-kit";
import {
  acceptsSidebarBlock,
  getDropRules,
  currentSourceId,
  draggedBlockLabel,
  getLastTrailingTarget,
  isTrailingType,
  isWholeDragType,
  setLastTrailingTarget,
  subscribeLastTrailingTarget,
} from "@/components/extensions/DropRules";
import { BinIcon, DuplicateIcon, RemoveFormattingIcon } from "@/components/ui-kit/Icon";
import { cn } from "@/lib";
import type { Node } from "@tiptap/pm/model";
import type { EditorState } from "@tiptap/pm/state";
import type { Editor, NodeViewWrapperProps } from "@tiptap/react";
import { NodeViewWrapper } from "@tiptap/react";
import { useAtomValue, useSetAtom } from "jotai";
import React, {
  forwardRef,
  type HTMLAttributes,
  useCallback,
  useEffect,
  useState,
  useRef,
} from "react";
import { v4 as uuidv4 } from "uuid";
import { combine } from "@atlaskit/pragmatic-drag-and-drop/combine";
import {
  draggable,
  dropTargetForElements,
  monitorForElements,
} from "@atlaskit/pragmatic-drag-and-drop/element/adapter";
import {
  attachClosestEdge,
  type Edge,
  extractClosestEdge,
} from "@atlaskit/pragmatic-drag-and-drop-hitbox/closest-edge";
import { createOrDuplicateNode } from "../../utils";
import {
  BLOCK_ACTION_LABELS,
  type BlockActionKey,
  type BlockActionOptions,
  afterBlockAction,
  findBlockPos,
  focusBlockAt,
  getPanelButtons,
  MOVE_BLOCK_LABEL,
  registerBlockActions,
} from "./blockActions";
import { readOnlyAtom } from "../../TemplateEditor/store";
import { Handle } from "../Handle";
import { selectedNodeAtom } from "../TextMenu/store";
import { DropIndicatorPlaceholder } from "../DropIndicatorPlaceholder";
import { resolveColumnDropZone } from "./resolveColumnDropZone";

export interface SortableItemWrapperProps extends NodeViewWrapperProps {
  children: React.ReactNode;
  id: string;
  className?: string;
  editor: Editor;
  getPos?: (() => number) | boolean;
  /** If true, this element will not accept drops (but can still be dragged) */
  disableDropTarget?: boolean;
}

function useMountStatus() {
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    const timeout = setTimeout(() => setIsMounted(true), 500);

    return () => clearTimeout(timeout);
  }, []);

  return isMounted;
}

export const SortableItemWrapper = ({
  children,
  id,
  className,
  editor,
  getPos: _getPos, // Extract getPos to prevent it from being passed to DOM element
  disableDropTarget = false,
  ...props
}: SortableItemWrapperProps) => {
  // Suppress unused variable warning for _getPos
  void _getPos;
  const elementRef = useRef<HTMLDivElement>(null);
  const handleRef = useRef<HTMLButtonElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  // The dragged block's text, shown in an inline drop ghost so the row reads as reordered.
  const [dragLabel, setDragLabel] = useState<string | null>(null);
  // A dragged whole-drag block leaves its slot only while another block is the target, so
  // moving back off the others brings its slot back to drop it where it was.
  const [isMovedAway, setIsMovedAway] = useState(false);

  useEffect(() => {
    if (!editor) return;
    return monitorForElements({
      canMonitor: ({ source }) => currentSourceId(editor, source.data) === id,
      onDrag: ({ location }) => {
        const target = location.current.dropTargets[0]?.data as
          | { id?: string; nodeType?: string; outOfRow?: boolean }
          | undefined;
        const kept = getLastTrailingTarget();
        setIsMovedAway(
          (!!target &&
            target.id !== id &&
            (isWholeDragType(editor, target.nodeType) || !!target.outOfRow)) ||
            (!!kept && kept.id !== id)
        );
      },
      onDrop: () => setIsMovedAway(false),
    });
  }, [editor, id]);
  const [closestEdge, setClosestEdge] = useState<Edge | null>(null);
  const [dragType, setDragType] = useState<string | null>(null);
  const lastEdgeRef = useRef<Edge | null>(null);

  // A trailing-row drag draws its ghost on the block the shared target names. It stays
  // across a gap in the row (see getLastTrailingTarget) and goes once the drag moves on.
  useEffect(
    () =>
      subscribeLastTrailingTarget(() => {
        const target = getLastTrailingTarget();
        const edge = target?.id === id ? target.edge : null;
        const shown = lastEdgeRef.current;
        if (!edge && shown !== "left" && shown !== "right") return;
        if (edge && target) {
          setDragType(target.dragType);
          setDragLabel(target.label);
        }
        if (edge !== shown) {
          lastEdgeRef.current = edge;
          setClosestEdge(edge);
          if (!edge) setDragType(null);
        }
      }),
    [id]
  );
  const bottomEdgeStableRef = useRef<boolean>(false);
  const bottomEdgeClearTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const lastMouseYRef = useRef<number | null>(null);
  const mouseMoveCleanupRef = useRef<(() => void) | null>(null);
  // Cached vertical band (top/bottom) covered by a column's cells. Used to
  // decide whether the cursor is over the cells (cells own the drop) or in the
  // column's padding strips above/below the cells (drop before/after column).
  // Captured whenever no indicator is rendered on this wrapper (edge is null).
  // While an edge is active we keep using the cached band to avoid indicator
  // flicker caused by local layout shifts during drag (e.g. neighboring
  // indicators appearing/disappearing and shifting the cells).
  const stableCellBandRef = useRef<{ top: number; bottom: number } | null>(null);
  const isReadOnly = useAtomValue(readOnlyAtom);
  const mounted = useMountStatus();
  const mountedWhileDragging = isDragging && !mounted;

  // Type for node info result
  type NodeInfo = { node: Node; pos: number; parent: Node | null; index: number } | null;

  // Helper to find node information (position, parent, index)
  // We use a ref to store the finding function to avoid recreating it if deps change
  // But we need id and editor to be fresh.
  // Actually, we can just use editor directly in the useEffect or callback.

  const findNodeInfo = useCallback((): NodeInfo => {
    if (!editor || !id) return null;

    let result: NodeInfo = null;

    // Iterate through all descendants to find the node
    // We use descendants instead of child loop to find nested nodes (like in columns)
    editor.state.doc.descendants((node, pos, parent) => {
      if (node.attrs?.id === id) {
        // Calculate index in parent
        let index = 0;
        if (parent) {
          parent.content.forEach((child, _offset, i) => {
            if (child === node) index = i;
          });
        }
        result = { node, pos, parent, index };
        return false; // Stop traversal
      }
      return true; // Continue traversal
    });

    return result;
  }, [id, editor]);

  // Helper to check if this is the last element in its container
  const isLastElement = useCallback(() => {
    if (!editor) return false;

    const info = findNodeInfo();
    if (!info || !info.parent) return false;

    return info.index === info.parent.childCount - 1;
  }, [editor, findNodeInfo]);

  // An editor whose DropRules fix its first block keeps it first, such as a header line
  const isFixedFirstElement = useCallback(() => {
    if (!editor || !getDropRules(editor)?.fixedFirstBlock) return false;

    const info = findNodeInfo();
    return !!info && info.parent === editor.state.doc && info.index === 0;
  }, [editor, findNodeInfo]);

  useEffect(() => {
    const element = elementRef.current;
    const handle = handleRef.current;

    if (!element) return;
    if (isReadOnly) return;

    // Detect if we're inside a Shadow DOM - drag handles don't work in Shadow DOM
    // due to pragmatic-drag-and-drop's internal handle validation
    const isInShadowDom = element.getRootNode() instanceof ShadowRoot;

    // A trailing-row drag (Teams buttons) shows its indicator beside this block, or not at
    // all; the top/bottom stability rules below are for vertical drops only.
    const applyTrailingEdge = (
      selfData: Record<string | symbol, unknown>,
      sourceData: Record<string | symbol, unknown>
    ): boolean => {
      const sourceDragType = (sourceData as { dragType?: string }).dragType;
      if (!isTrailingType(editor, sourceDragType)) return false;
      if (getDropRules(editor)?.layoutTrailingDrop) return true;
      const edge = sourceData.id === id ? null : extractClosestEdge(selfData);
      if (edge !== "left" && edge !== "right") {
        setLastTrailingTarget(null);
        return true;
      }
      // A drag from outside the row (the Teams "…" menu) brings its label along.
      const label = draggedBlockLabel(editor, sourceData);
      // The block that draws the ghost picks it up from the shared target (see below).
      setLastTrailingTarget({ id, edge, dragType: sourceDragType ?? null, label });
      return true;
    };

    const cleanup = combine(
      draggable({
        element,
        // Disable drag handle in Shadow DOM contexts (it doesn't work due to event re-targeting)
        // A whole-drag block (Teams button) has no grip: the block itself is the source.
        dragHandle:
          isInShadowDom || isWholeDragType(editor, findNodeInfo()?.node.type.name)
            ? undefined
            : handle || undefined,
        canDrag: () => !isFixedFirstElement(),
        getInitialData: () => {
          const info = findNodeInfo();

          // Detect node type for drag label
          let nodeType = "text";
          if (info) {
            const node = info.node;
            switch (node.type.name) {
              case "heading":
                nodeType = "heading";
                break;
              case "paragraph":
                nodeType = "text";
                break;
              case "imageBlock":
                nodeType = "image";
                break;
              case "divider":
                nodeType = node.attrs?.spacer ? "spacer" : "divider";
                break;
              case "button":
                nodeType = "button";
                break;
              case "customCode":
                nodeType = "customCode";
                break;
              case "jsonnet":
                nodeType = "jsonnet";
                break;
              case "column":
                nodeType = "column";
                break;
              case "list":
                nodeType = "list";
                break;
            }
          }

          const isRoot = info?.parent === editor.state.doc;
          const parentIsColumnCell = info?.parent?.type.name === "columnCell";

          return {
            id,
            type: isRoot ? "editor" : parentIsColumnCell ? "column-cell-item" : "nested-drag",
            index: info?.index ?? 0,
            dragType: nodeType,
            pos: info?.pos,
            originalIndex: info?.index ?? 0,
            // If inside column cell, include column details
            columnId: parentIsColumnCell ? info?.parent?.attrs.columnId : undefined,
            cellIndex: parentIsColumnCell ? info?.parent?.attrs.index : undefined,
          };
        },
        onGenerateDragPreview: () => {
          // Hide elements that shouldn't appear in drag preview
          const noDragPreviewElements = element.querySelectorAll("[data-no-drag-preview]");
          const originalDisplayValues: string[] = [];

          noDragPreviewElements.forEach((el, index) => {
            const htmlEl = el as HTMLElement;
            originalDisplayValues[index] = htmlEl.style.display;
            htmlEl.style.display = "none";
          });

          // Restore after preview is generated (in next tick)
          requestAnimationFrame(() => {
            noDragPreviewElements.forEach((el, index) => {
              const htmlEl = el as HTMLElement;
              htmlEl.style.display = originalDisplayValues[index];
            });
          });
        },
        onDragStart: () => {
          setIsDragging(true);
          document.body.style.cursor = "grabbing";

          // Track mouse position during drag
          const handleMouseMove = (e: MouseEvent) => {
            lastMouseYRef.current = e.clientY;
          };
          document.addEventListener("mousemove", handleMouseMove);

          // Store cleanup function
          mouseMoveCleanupRef.current = () => {
            document.removeEventListener("mousemove", handleMouseMove);
          };

          // Temporarily disable editor to prevent text cursor
          if (editor && editor.isEditable) {
            editor.setEditable(false);
          }
        },
        onDrop: () => {
          setIsDragging(false);
          document.body.style.cursor = "";

          // Clean up mouse tracking
          if (mouseMoveCleanupRef.current) {
            mouseMoveCleanupRef.current();
            mouseMoveCleanupRef.current = null;
          }

          // Re-enable editor
          if (editor) {
            editor.setEditable(true);
          }
        },
      }),
      dropTargetForElements({
        element,
        getData: ({ input, element: targetElement, source }) => {
          const info = findNodeInfo();
          const isRoot = info?.parent === editor.state.doc;
          const parentIsColumnCell = info?.parent?.type.name === "columnCell";

          const data = {
            id,
            type: isRoot ? "editor" : parentIsColumnCell ? "column-cell-item" : "nested-drag",
            index: info?.index ?? 0,
            pos: info?.pos,
            nodeType: info?.node.type.name,
            columnId: parentIsColumnCell ? info?.parent?.attrs.columnId : undefined,
            cellIndex: parentIsColumnCell ? info?.parent?.attrs.index : undefined,
          };

          // Columns own two distinct drop systems that must not overlap (cells
          // vs. before/after the whole column). The decision is delegated to the
          // pure resolveColumnDropZone helper; see its docs for the rules.
          const isColumn = targetElement.getAttribute("data-node-type") === "column";
          if (isColumn) {
            const parentNode = info?.parent ?? null;
            const isRootColumn = parentNode === editor.state.doc;
            const columnIndex = info?.index ?? -1;
            const siblingCount = parentNode?.childCount ?? 0;

            const prevSibling =
              parentNode && columnIndex > 0 ? parentNode.child(columnIndex - 1) : null;
            const nextSibling =
              parentNode && columnIndex >= 0 && columnIndex < siblingCount - 1
                ? parentNode.child(columnIndex + 1)
                : null;
            const prevIsColumn = prevSibling?.type.name === "column";
            const nextIsColumn = nextSibling?.type.name === "column";

            // Cache the cells' band while no edge is active to keep detection
            // stable when indicators appearing/disappearing shift the layout.
            if (lastEdgeRef.current === null) {
              const cellEls = targetElement.querySelectorAll("[data-column-cell]");
              if (cellEls.length > 0) {
                let top = Infinity;
                let bottom = -Infinity;
                cellEls.forEach((cellEl) => {
                  const rect = (cellEl as HTMLElement).getBoundingClientRect();
                  top = Math.min(top, rect.top);
                  bottom = Math.max(bottom, rect.bottom);
                });
                stableCellBandRef.current = { top, bottom };
              }
            }

            const zone = resolveColumnDropZone({
              isRootColumn,
              columnIndex,
              siblingCount,
              prevIsColumn,
              nextIsColumn,
              mouseY: input.clientY,
              cellBand: stableCellBandRef.current,
            });

            if (zone === "before") {
              return attachClosestEdge(data, {
                input,
                element: targetElement,
                allowedEdges: ["top"],
              });
            }
            if (zone === "after") {
              return attachClosestEdge(data, {
                input,
                element: targetElement,
                allowedEdges: ["bottom"],
              });
            }
            if (zone === "into-cells") {
              return {
                ...data,
                disableDropIndicator: true,
              };
            }
            // zone === "fallthrough": cells not measured yet → continue to the
            // generic edge logic below.
          }

          // A trailing-row block (Teams buttons) dropped on another one lands beside it.
          if (
            isTrailingType(editor, (source?.data as { dragType?: string } | undefined)?.dragType) &&
            isTrailingType(editor, data.nodeType)
          ) {
            // Left or right half of the hovered button, measured on the row as shown: a
            // moved button leaves its slot while dragged, so the halves match the result.
            return attachClosestEdge(data, {
              input,
              element: targetElement,
              allowedEdges: ["left", "right"],
            });
          }

          // Check if this element is INSIDE a column cell
          // If so, we want to enable edge detection relative to THIS element for local reordering
          // But we need to make sure it doesn't conflict with main editor reordering
          const columnCellParent = targetElement.closest('[data-column-cell="true"]');
          if (columnCellParent) {
            // It's inside a column cell. Standard edge detection will work,
            // but we need to ensure the drop handler knows this is a nested drag
            // The type "nested-drag" or "column-cell-item" in source data helps
          }

          // For the last element, create a more forgiving bottom edge detection
          if (isLastElement() && element) {
            const rect = element.getBoundingClientRect();
            const mouseY = input.clientY;
            const elementMidpoint = rect.top + rect.height / 2;

            // If mouse is below the midpoint (even slightly), prefer bottom edge
            // This creates a larger "bottom zone" that's more stable
            if (mouseY >= elementMidpoint) {
              // If mouse is significantly below the element, definitely use bottom edge
              if (mouseY > rect.bottom) {
                return {
                  ...data,
                  [Symbol.for("closestEdge")]: "bottom",
                };
              }
              // If mouse is in the lower half of the element, prefer bottom edge
              // but still use attachClosestEdge for proper calculation
            }
          }

          // Attach closest edge information for proper drop positioning
          // Allow bottom edge only for the last element
          const edges: Edge[] = isFixedFirstElement()
            ? ["bottom"]
            : isLastElement()
              ? ["top", "bottom"]
              : ["top"];

          return attachClosestEdge(data, {
            input,
            element: targetElement,
            allowedEdges: edges,
          });
        },
        canDrop: ({ source }) => {
          // If drop target is disabled, reject all drops
          if (disableDropTarget) {
            return false;
          }

          // Disallow dropping columns inside column cells (no nested columns)
          const sourceDragType = (source.data as { dragType?: string })?.dragType;
          const isInsideColumnCell = element?.closest('[data-column-cell="true"]') !== null;
          if (sourceDragType === "column" && isInsideColumnCell) {
            return false;
          }

          // An editor whose DropRules list sidebar types takes only those from the sidebar
          if (source.data.type === "sidebar" && !acceptsSidebarBlock(editor, sourceDragType)) {
            return false;
          }

          // A trailing-row block only lands beside its own kind; elsewhere the editor
          // drop zone takes it to the end of the row.
          if (
            isTrailingType(editor, sourceDragType) &&
            !isTrailingType(editor, findNodeInfo()?.node.type.name)
          ) {
            return false;
          }

          // Only block the dragging element itself
          // (edge-specific blocking is handled in onDragEnter/onDrag).
          // A whole-drag block (Teams button) is its own target: dropping it back on its
          // slot keeps it where it was.
          if (source.data.id === id) {
            return isWholeDragType(editor, findNodeInfo()?.node.type.name);
          }

          return true;
        },
        onDragEnter: ({ self, source, location }) => {
          // Hide indicators when dragging columns over column cells
          const sourceDragType = (source.data as { dragType?: string })?.dragType;
          const isInsideColumnCell = element?.closest('[data-column-cell="true"]') !== null;
          if (sourceDragType === "column" && isInsideColumnCell) {
            setClosestEdge(null);
            return;
          }
          // Hide indicators when dragging columns over another column block
          if (
            sourceDragType === "column" &&
            (self.data as { nodeType?: string })?.nodeType === "column"
          ) {
            setClosestEdge(null);
            return;
          }

          // Drop indicator disabled (e.g. cursor over a column's cells). Reset
          // the edge tracking so the cells' band is recomputed and the
          // before/after-column indicator can re-appear when the cursor returns
          // to a padding strip.
          if (self.data.disableDropIndicator) {
            setClosestEdge(null);
            bottomEdgeStableRef.current = false;
            lastEdgeRef.current = null;
            return;
          }

          // Check if this element is INSIDE a list - if so, don't show indicators
          // The list itself handles drops, not its content
          const isInsideList = element?.closest('[data-type="list"]') !== null;
          if (isInsideList) {
            setClosestEdge(null);
            return;
          }

          // Clear any pending timeout when re-entering
          if (bottomEdgeClearTimeoutRef.current) {
            clearTimeout(bottomEdgeClearTimeoutRef.current);
            bottomEdgeClearTimeoutRef.current = null;
          }

          // If a nested drop target is foremost (e.g. a column cell under the
          // cursor), let it own the drop and hide our own indicator. Columns
          // only attach an edge when the cursor is in their padding strips,
          // where the column wrapper itself is the foremost target, so this
          // never suppresses a legitimate before/after-column indicator.
          const dropTargets = location.current.dropTargets;
          if (dropTargets.length > 0 && dropTargets[0].element !== element) {
            setClosestEdge(null);
            bottomEdgeStableRef.current = false;
            lastEdgeRef.current = null;
            return;
          }

          if (applyTrailingEdge(self.data, source.data)) return;

          const edge = extractClosestEdge(self.data);
          let newEdge: Edge | null = edge;
          const isLast = isLastElement();

          // Get real-time mouse position from the event
          const currentMouseY = location?.current?.input?.clientY ?? lastMouseYRef.current;
          if (currentMouseY !== null) {
            lastMouseYRef.current = currentMouseY;
          }

          // Track the type being dragged
          const sourceData = source.data as { dragType?: string };
          setDragType(sourceData.dragType || null);

          // Don't show bottom indicator if this is the last element being dragged
          if (edge === "bottom" && isLast && source.data.id === id) {
            newEdge = null;
          }

          // For the last element, prioritize stability - check this BEFORE other edge logic
          // Only apply stability when dragging within the editor (not from sidebar)
          const isEditorDrag =
            source.data.type === "editor" || source.data.type === "column-cell-item";
          if (isLast && isEditorDrag) {
            // If we detect "top" edge, check mouse position to determine if we should trust it
            if (edge === "top") {
              const element = elementRef.current;
              if (element) {
                const rect = element.getBoundingClientRect();
                // Use real-time mouse position, fallback to tracked position, then element midpoint
                const mouseY = currentMouseY ?? lastMouseYRef.current ?? rect.top + rect.height / 2;
                const elementMidpoint = rect.top + rect.height / 2;
                const elementHeight = rect.height;
                // Use relative threshold: 30% of element height, minimum 10px, maximum 30px
                // This works better for narrow elements like dividers
                const TOP_THRESHOLD = Math.max(10, Math.min(30, elementHeight * 0.3));

                // If mouse is clearly above the element, allow top edge and clear stability
                if (mouseY < elementMidpoint - TOP_THRESHOLD) {
                  bottomEdgeStableRef.current = false;
                  newEdge = "top";
                } else if (bottomEdgeStableRef.current) {
                  // If we have stability and mouse is not clearly above, maintain bottom
                  newEdge = "bottom";
                } else {
                  // No stability set yet, and mouse is near midpoint - allow top if detected
                  newEdge = "top";
                }
              } else {
                // No element ref, allow top edge if detected
                bottomEdgeStableRef.current = false;
                newEdge = "top";
              }
            } else if (bottomEdgeStableRef.current) {
              // We have stability set, maintain bottom edge unless we get clear top signal
              newEdge = "bottom";
            } else if (edge === "bottom") {
              // First time detecting bottom edge - lock it in
              bottomEdgeStableRef.current = true;
              newEdge = "bottom";
            }
            // If edge is null and we're not stable, let it be null (but don't set stable state)
          } else if (isLast && !isEditorDrag) {
            // When dragging from sidebar, reset stability and allow normal edge detection
            bottomEdgeStableRef.current = false;
          }

          // Block "top" edge of element immediately after dragging element
          // (but only if we're not maintaining a stable bottom edge)
          if (
            !bottomEdgeStableRef.current &&
            (source.data.type === "editor" || source.data.type === "column-cell-item") &&
            typeof source.data.index === "number"
          ) {
            const sourceIndex = source.data.index;
            const targetInfo = findNodeInfo();
            const targetIndex = targetInfo?.index ?? 0;

            // Only if in same container
            // This requires checking container match, but simple index check is mostly safe locally
            if (targetIndex === sourceIndex + 1 && edge === "top") {
              // If parent is same (we assume so for local optimization, drop handler does real check)
              newEdge = null;
            }
          }

          // Only update if edge actually changed (prevents unnecessary re-renders)
          if (newEdge !== lastEdgeRef.current) {
            lastEdgeRef.current = newEdge;
            setClosestEdge(newEdge);
          }
        },
        onDrag: ({ self, source, location }) => {
          // Hide indicators when dragging columns over column cells
          const sourceDragType = (source.data as { dragType?: string })?.dragType;
          const isInsideColumnCell = element?.closest('[data-column-cell="true"]') !== null;
          if (sourceDragType === "column" && isInsideColumnCell) {
            setClosestEdge(null);
            return;
          }
          // Hide indicators when dragging columns over another column block
          if (
            sourceDragType === "column" &&
            (self.data as { nodeType?: string })?.nodeType === "column"
          ) {
            setClosestEdge(null);
            return;
          }

          // Drop indicator disabled (e.g. cursor over a column's cells). Reset
          // the edge tracking so the cells' band is recomputed and the
          // before/after-column indicator can re-appear when the cursor returns
          // to a padding strip.
          if (self.data.disableDropIndicator) {
            setClosestEdge(null);
            bottomEdgeStableRef.current = false;
            lastEdgeRef.current = null;
            return;
          }

          // Check if this element is INSIDE a list - if so, don't show indicators
          // The list itself handles drops, not its content
          const isInsideList = element?.closest('[data-type="list"]') !== null;
          if (isInsideList) {
            setClosestEdge(null);
            return;
          }

          // Clear any pending timeout when dragging (mouse is still over element)
          if (bottomEdgeClearTimeoutRef.current) {
            clearTimeout(bottomEdgeClearTimeoutRef.current);
            bottomEdgeClearTimeoutRef.current = null;
          }

          // If a nested drop target is foremost (e.g. a column cell under the
          // cursor), let it own the drop and hide our own indicator. See
          // onDragEnter for the rationale.
          const dropTargets = location.current.dropTargets;
          if (dropTargets.length > 0 && dropTargets[0].element !== element) {
            setClosestEdge(null);
            return;
          }

          if (applyTrailingEdge(self.data, source.data)) return;

          // Get real-time mouse position from the event
          const currentMouseY = location?.current?.input?.clientY ?? lastMouseYRef.current;
          if (currentMouseY !== null) {
            lastMouseYRef.current = currentMouseY;
          }

          const edge = extractClosestEdge(self.data);
          let newEdge: Edge | null = edge;
          const isLast = isLastElement();

          // Track the type being dragged
          const sourceData = source.data as { dragType?: string };
          setDragType(sourceData.dragType || null);

          // Don't show bottom indicator if this is the last element being dragged
          if (edge === "bottom" && isLast && source.data.id === id) {
            newEdge = null;
          }

          // For the last element, prioritize stability - check this BEFORE other edge logic
          // Only apply stability when dragging within the editor (not from sidebar)
          const isEditorDrag =
            source.data.type === "editor" || source.data.type === "column-cell-item";
          if (isLast && isEditorDrag) {
            // If we detect "top" edge, check mouse position to determine if we should trust it
            if (edge === "top") {
              const element = elementRef.current;
              if (element) {
                const rect = element.getBoundingClientRect();
                // Use real-time mouse position, fallback to tracked position, then element midpoint
                const mouseY = currentMouseY ?? lastMouseYRef.current ?? rect.top + rect.height / 2;
                const elementMidpoint = rect.top + rect.height / 2;
                const elementHeight = rect.height;
                // Use relative threshold: 30% of element height, minimum 10px, maximum 30px
                // This works better for narrow elements like dividers
                const TOP_THRESHOLD = Math.max(10, Math.min(30, elementHeight * 0.3));

                // If mouse is clearly above the element, allow top edge and clear stability
                if (mouseY < elementMidpoint - TOP_THRESHOLD) {
                  bottomEdgeStableRef.current = false;
                  newEdge = "top";
                } else if (bottomEdgeStableRef.current) {
                  // If we have stability and mouse is not clearly above, maintain bottom
                  newEdge = "bottom";
                } else {
                  // No stability set yet, and mouse is near midpoint - allow top if detected
                  newEdge = "top";
                }
              } else {
                // No element ref, allow top edge if detected
                bottomEdgeStableRef.current = false;
                newEdge = "top";
              }
            } else if (bottomEdgeStableRef.current) {
              // We have stability set, maintain bottom edge unless we get clear top signal
              newEdge = "bottom";
            } else if (edge === "bottom") {
              // First time detecting bottom edge - lock it in
              bottomEdgeStableRef.current = true;
              newEdge = "bottom";
            }
            // If edge is null and we're not stable, let it be null (but don't set stable state)
          } else if (isLast && !isEditorDrag) {
            // When dragging from sidebar, reset stability and allow normal edge detection
            bottomEdgeStableRef.current = false;
          }

          // Block "top" edge of element immediately after dragging element
          // (but only if we're not maintaining a stable bottom edge)
          if (
            !bottomEdgeStableRef.current &&
            (source.data.type === "editor" || source.data.type === "column-cell-item") &&
            typeof source.data.index === "number"
          ) {
            const sourceIndex = source.data.index;
            const targetInfo = findNodeInfo();
            const targetIndex = targetInfo?.index ?? 0;

            if (targetIndex === sourceIndex + 1 && edge === "top") {
              newEdge = null;
            }
          }

          // Only update if edge actually changed (prevents unnecessary re-renders)
          if (newEdge !== lastEdgeRef.current) {
            lastEdgeRef.current = newEdge;
            setClosestEdge(newEdge);
          }
        },
        onDragLeave: ({ source, location }) => {
          // A trailing-row ghost stays while the pointer crosses a gap in the row (see
          // getLastTrailingTarget); another block or leaving the row clears it.
          if (
            isTrailingType(editor, (source.data as { dragType?: string }).dragType) &&
            (getDropRules(editor)?.layoutTrailingDrop ||
              (getLastTrailingTarget()?.id === id &&
                location.current.dropTargets[0]?.data.id === "editor-drop-zone"))
          ) {
            return;
          }
          // For the last element with stable bottom edge, don't clear immediately
          // This prevents flickering when mouse briefly leaves the element bounds
          // Use a timeout to clear if mouse doesn't return within a reasonable time
          if (isLastElement() && bottomEdgeStableRef.current) {
            // Check if mouse is still below the element (user wants to drop at bottom)
            const elementRect = element?.getBoundingClientRect();
            const mouseY = lastMouseYRef.current;

            // If mouse is below the element's bottom edge, keep the indicator stable
            // This handles the case where mouse moves into empty space below the last element
            if (elementRect && mouseY !== null && mouseY >= elementRect.bottom - 10) {
              // Mouse is in the "bottom drop zone" - don't clear, just return
              // The indicator will stay visible
              return;
            }

            // Clear any existing timeout
            if (bottomEdgeClearTimeoutRef.current) {
              clearTimeout(bottomEdgeClearTimeoutRef.current);
            }
            // Set a timeout to clear the stable bottom edge if mouse doesn't return
            bottomEdgeClearTimeoutRef.current = setTimeout(() => {
              bottomEdgeStableRef.current = false;
              lastEdgeRef.current = null;
              stableCellBandRef.current = null;
              setClosestEdge(null);
              setDragType(null);
              bottomEdgeClearTimeoutRef.current = null;
            }, 150); // Short delay to prevent flicker, but clear if mouse moves away
          } else {
            // Not last element or not stable, clear normally
            if (bottomEdgeClearTimeoutRef.current) {
              clearTimeout(bottomEdgeClearTimeoutRef.current);
              bottomEdgeClearTimeoutRef.current = null;
            }
            bottomEdgeStableRef.current = false;
            lastEdgeRef.current = null;
            stableCellBandRef.current = null;
            setClosestEdge(null);
            setDragType(null);
          }
        },
        onDrop: () => {
          // Clear any pending timeout
          if (bottomEdgeClearTimeoutRef.current) {
            clearTimeout(bottomEdgeClearTimeoutRef.current);
            bottomEdgeClearTimeoutRef.current = null;
          }
          // Reset bottom edge stability
          bottomEdgeStableRef.current = false;
          lastEdgeRef.current = null;
          stableCellBandRef.current = null;
          setClosestEdge(null);
          setDragType(null);
        },
      })
    );

    // Cleanup function
    return () => {
      if (bottomEdgeClearTimeoutRef.current) {
        clearTimeout(bottomEdgeClearTimeoutRef.current);
        bottomEdgeClearTimeoutRef.current = null;
      }
      cleanup();
    };
  }, [id, isLastElement, isFixedFirstElement, editor, isReadOnly, findNodeInfo, disableDropTarget]);

  return (
    <SortableItem
      ref={elementRef}
      id={id}
      fadeIn={mountedWhileDragging}
      className={className}
      dragging={isDragging}
      movedAway={isMovedAway}
      closestEdge={closestEdge}
      dragType={dragType}
      dragLabel={dragLabel}
      handleRef={handleRef}
      contentRef={contentRef}
      editor={editor}
      {...props}
    >
      {children}
    </SortableItem>
  );
};

export interface SortableItemProps {
  children: React.ReactNode;
  id?: string;
  dragOverlay?: boolean;
  disabled?: boolean;
  dragging?: boolean;
  /** A dragged whole-drag block whose drop target is another block. */
  movedAway?: boolean;
  closestEdge?: Edge | null;
  dragType?: string | null;
  dragLabel?: string | null;
  handleRef?: React.RefObject<HTMLButtonElement>;
  contentRef?: React.RefObject<HTMLDivElement>;
  fadeIn?: boolean;
  className?: string;
  editor: Editor;
}

export interface NodeViewWrapperComponentProps extends HTMLAttributes<HTMLDivElement> {
  dragging?: never; // Prevent dragging from being passed to DOM
}

export const SortableItem = forwardRef<HTMLDivElement, SortableItemProps>(
  (
    {
      children,
      className,
      dragOverlay,
      handleRef,
      contentRef,
      closestEdge,
      dragType,
      dragLabel,
      id,
      editor,
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      fadeIn,
      dragging,
      movedAway,
      ...props
    },
    ref
  ) => {
    useEffect(() => {
      if (!dragOverlay) {
        return;
      }

      document.body.style.cursor = "grabbing";

      return () => {
        document.body.style.cursor = "";
      };
    }, [dragOverlay]);

    const setSelectedNode = useSetAtom(selectedNodeAtom);

    // Helper function to find node position by ID
    const findNodePositionById = (state: EditorState, targetId: string): number | null => {
      let foundPos: number | null = null;

      state.doc.descendants((node: Node, pos: number) => {
        if (foundPos !== null) return false; // Stop if already found
        if (node.attrs?.id === targetId) {
          foundPos = pos;
          return false; // Stop traversal
        }
        return true; // Continue traversal
      });

      return foundPos;
    };

    // Helper function to get node and position
    const getNodeAndPosition = useCallback(() => {
      if (!editor || !id) {
        return { node: null, pos: null };
      }

      const pos = findNodePositionById(editor.state, id);

      if (pos === null) {
        return { node: null, pos: null };
      }

      const node = editor.state.doc.nodeAt(pos);

      return { node, pos };
    }, [editor, id]);

    // Common method to clear selection
    const clearSelection = useCallback(() => {
      editor.commands.blur();
      setSelectedNode(null);
    }, [editor, setSelectedNode]);

    const deleteNode = useCallback(() => {
      if (!editor || !id) {
        return;
      }

      try {
        // Get node and position BEFORE any operations
        const { node, pos } = getNodeAndPosition();
        if (!node || pos === null) {
          return;
        }

        // Capture nodeSize before any state changes (node may be null if doc.nodeAt returned undefined)
        const nodeSize = node?.nodeSize;
        if (nodeSize == null) return;

        // Check if this is the last node in the document
        const isLastNode = editor.state.doc.childCount === 1;

        // Clear selection state
        setSelectedNode(null);
        editor.commands.updateSelectionState(null);

        // Delete immediately without setTimeout to avoid state drift
        const tr = editor.state.tr;
        tr.delete(pos, pos + nodeSize);
        tr.setMeta("addToHistory", true);

        // Dispatch the transaction
        editor.view.dispatch(tr);

        // If we deleted the last node, TipTap will automatically create an empty paragraph
        // We need to ensure it has a unique ID
        if (isLastNode) {
          setTimeout(() => {
            // The new paragraph will be at position 0
            const newNode = editor.state.doc.nodeAt(0);
            if (newNode && newNode.type.name === "paragraph" && !newNode.attrs.id) {
              const newId = `node-${uuidv4()}`;
              const tr = editor.state.tr;
              tr.setNodeMarkup(0, undefined, { ...newNode.attrs, id: newId });
              editor.view.dispatch(tr);

              // Dispatch a custom event to notify the Editor component about the new node
              const customEvent = new CustomEvent("node-duplicated", {
                detail: { newNodeId: newId },
              });
              document.dispatchEvent(customEvent);
            }
          }, 50);
        }
      } catch (error) {
        console.error("Error deleting node:", error);
      }
    }, [editor, id, getNodeAndPosition, setSelectedNode]);

    const removeFormatting = useCallback(() => {
      if (!editor || !id) return;

      try {
        // Get the current node and position
        const { node, pos } = getNodeAndPosition();
        if (!node || pos === null) return;

        // Button nodes don't support formatting, so nothing to remove
        if (node.type.name === "button") {
          return;
        }

        const isBlockquote = node.type.name === "blockquote";
        const isHeading = node.type.name === "heading";

        // Don't clear selection for blockquote or heading to keep cursor in place until setTimeout
        if (!isBlockquote && !isHeading) {
          clearSelection();
        }

        setTimeout(() => {
          // For headings, use text selection to remove marks without affecting node type
          if (isHeading) {
            const startPos = pos + 1;
            const size = node?.nodeSize;
            if (size == null) return;
            const endPos = pos + size - 1;

            // Select all content inside the heading and remove marks, then blur
            editor
              .chain()
              .setTextSelection({ from: startPos, to: endPos })
              .unsetAllMarks()
              .blur()
              .run();

            // Clear selection state after formatting removal
            setSelectedNode(null);
            editor.commands.updateSelectionState(null);

            return;
          }

          const chain = editor.chain();

          // Set node selection and remove all marks
          chain.setNodeSelection(pos).unsetAllMarks();

          // For blockquote nodes, find and format the child content
          if (isBlockquote && node.content && node.content.firstChild) {
            const childNode = node.content.firstChild;
            // Only convert to paragraph if it's not already a paragraph
            if (childNode.type.name !== "paragraph") {
              chain.setParagraph();
            }
          }
          // For non-blockquote nodes that aren't paragraphs, convert to paragraph
          else if (node.type.name !== "paragraph" && !isBlockquote) {
            chain.setParagraph();
          }

          chain.run();

          // For blockquote, keep focus inside after removing formatting
          if (isBlockquote) {
            // Re-select the node after formatting is removed
            const newNodeAndPos = getNodeAndPosition();
            if (newNodeAndPos.node && newNodeAndPos.pos !== null) {
              setSelectedNode(newNodeAndPos.node);
              editor.commands.updateSelectionState(newNodeAndPos.node);
            }
          }
        }, 100);
      } catch (error) {
        console.error("Error removing formatting:", error);
      }
    }, [editor, id, getNodeAndPosition, clearSelection, setSelectedNode]);

    const duplicateNode = useCallback(() => {
      if (!editor || !id) return;

      try {
        // Clear selection first
        clearSelection();

        setTimeout(() => {
          const { node, pos } = getNodeAndPosition();
          if (!node || pos === null) return;

          // Get the node type and attributes
          const nodeType = node.type.name;
          const nodeAttrs = { ...node.attrs };

          // Remove the id from the source attributes as we'll generate a new one
          delete nodeAttrs.id;

          // Get the position to insert the duplicate (right after the current node)
          const size = node?.nodeSize;
          if (size == null) return;
          const insertPos = pos + size;

          // Use the createOrDuplicateNode utility to create the duplicate
          createOrDuplicateNode(
            editor,
            nodeType,
            insertPos,
            nodeAttrs,
            (node) => setSelectedNode(node as Node),
            node.content
          );
        }, 100);
      } catch (error) {
        console.error("Error duplicating node:", error);
      }
    }, [editor, id, getNodeAndPosition, clearSelection, setSelectedNode]);

    // From the keyboard, focus goes back to the editor once an action is done,
    // on the block the action leaves behind, so the keys and undo go on working.
    // The actions themselves are the ones a click runs; this follows them up
    // after their own timers (100ms, and 50ms more for a new block's id).
    const focusBlock = useCallback(
      (pos: number | null, caret: "start" | "end" = "start") => {
        if (pos === null || editor.isDestroyed) return;
        const block = focusBlockAt(editor, pos, caret);
        if (block) setSelectedNode(block);
      },
      [editor, setSelectedNode]
    );

    const runAction = useCallback(
      (action: BlockActionKey, { keyboard }: BlockActionOptions) => {
        if (!editor || !id) return;
        if (action === "removeFormatting") {
          removeFormatting();
          if (keyboard) afterBlockAction(110, () => focusBlock(findBlockPos(editor, id), "end"));
          return;
        }
        if (action === "duplicate") {
          duplicateNode();
          if (keyboard) {
            // The copy goes in right after the block.
            afterBlockAction(170, () => {
              const pos = findBlockPos(editor, id);
              const size = pos === null ? null : editor.state.doc.nodeAt(pos)?.nodeSize;
              focusBlock(pos === null || size == null ? null : pos + size, "end");
            });
          }
          return;
        }

        const { pos } = getNodeAndPosition();
        const $block = pos === null ? null : editor.state.doc.resolve(pos);
        const onlyChild = $block?.parent.childCount === 1;
        deleteNode();
        if (!keyboard || pos === null || !$block) return;
        if (onlyChild) {
          // The editor's replacement paragraph gets its id after 50ms. A block
          // nested in a column leaves an empty cell: go to the column.
          if ($block.depth === 0) afterBlockAction(60, () => focusBlock(0));
          else focusBlock($block.before(1));
          return;
        }
        // The block that took the deleted one's place, or the one before it.
        const { doc } = editor.state;
        const $gap = doc.resolve(Math.min(pos, doc.content.size));
        const index = $gap.index();
        if (index < $gap.parent.childCount) focusBlock(pos);
        else if (index > 0) focusBlock(pos - $gap.parent.child(index - 1).nodeSize, "end");
      },
      [editor, id, removeFormatting, duplicateNode, deleteNode, getNodeAndPosition, focusBlock]
    );

    // The text toolbar offers these actions for the selected text block.
    const panelRef = useRef<HTMLDivElement>(null);
    const runActionRef = useRef(runAction);
    runActionRef.current = runAction;
    useEffect(() => {
      if (!editor || !id || dragOverlay) return;
      return registerBlockActions(editor, id, {
        run: (action, options) => runActionRef.current(action, options),
        getPanel: () => panelRef.current,
      });
    }, [editor, id, dragOverlay]);

    // Keys in the panel. Tab and Shift+Tab move between its buttons (the email
    // editor's Tab handler takes Tab past the last one on to the next block).
    // Shift+Tab from the first one, and Escape, go back to the block.
    const onPanelKeyDown = useCallback(
      (event: React.KeyboardEvent<HTMLDivElement>) => {
        const buttons = getPanelButtons(panelRef.current);
        const index = buttons.indexOf(event.target as HTMLButtonElement);
        if (index === -1) return;
        if (event.key !== "Escape" && event.key !== "Tab") return;
        const next = event.key === "Tab" ? index + (event.shiftKey ? -1 : 1) : -1;
        if (next >= buttons.length) return;
        event.preventDefault();
        event.stopPropagation();
        if (next >= 0) buttons[next].focus();
        else focusBlock(id ? findBlockPos(editor, id) : null, "end");
      },
      [editor, id, focusBlock]
    );

    // A click from Enter or Space has no pointer behind it (detail 0).
    const onActionClick = (action: BlockActionKey) => (event: React.MouseEvent) => {
      event.stopPropagation();
      runAction(action, { keyboard: event.detail === 0 });
    };

    const { node } = getNodeAndPosition();

    return (
      <NodeViewWrapper
        ref={ref}
        data-cypress="draggable-item"
        data-node-view-wrapper
        data-id={id}
        className={cn(
          "courier-flex courier-relative draggable-item",
          closestEdge === "left" || closestEdge === "right"
            ? "courier-flex-row"
            : "courier-flex-col",
          // A dragged whole-drag block stays in its slot, dimmed, until another block is the
          // target; then it leaves the slot and the ghost shows where it lands.
          dragging &&
            isWholeDragType(editor, node?.type.name) &&
            (movedAway ? "courier-hidden" : "courier-opacity-40"),
          //  dragging && "is-dragging courier-opacity-50",
          className
        )}
        {...props}
      >
        {/* Top edge drag indicator */}
        {closestEdge === "top" && <DropIndicatorPlaceholder type={dragType} />}
        {closestEdge === "left" && (
          <DropIndicatorPlaceholder type={dragType} label={dragLabel} inline="before" />
        )}

        {/* `courier-pl-10` reserves the in-row strip the absolutely-positioned
            handle below sits on. Every channel needs it, and removing it here
            painted the handle over the leading characters in Slack and MS Teams,
            which (unlike SMS, Push, Inbox, the theme and the brand editor) do not
            reset `.draggable-item` padding themselves. The email canvas drops it
            for TOP-LEVEL blocks only and supplies a real gutter instead — see the
            drag-gutter block in `styles.css`. */}
        <div className="courier-flex courier-items-center courier-justify-center courier-gap-2 courier-pl-10">
          {/* Out of the tab order: there is no keyboard drag. */}
          <Handle
            ref={handleRef}
            className="courier-absolute courier-left-[-8px]"
            tabIndex={-1}
            aria-label={MOVE_BLOCK_LABEL}
            data-no-drag-preview
          />
          <div ref={contentRef} className="courier-flex-1 courier-grow draggable-content-wrapper">
            {children}
          </div>
          <div
            ref={panelRef}
            data-no-drag-preview
            role="group"
            aria-label="Block actions"
            onKeyDown={onPanelKeyDown}
            className={cn(
              "courier-actions-panel courier-absolute courier-right-[-50px] courier-rounded-lg courier-border courier-border-border courier-bg-background courier-shadow-md courier-hidden courier-items-center courier-justify-center courier-z-50 hover:courier-z-[100000]",
              dragging && "!courier-hidden"
            )}
          >
            {node?.type.name !== "imageBlock" &&
              node?.type.name !== "divider" &&
              node?.type.name !== "spacer" &&
              node?.type.name !== "button" &&
              node?.type.name !== "column" &&
              node?.type.name !== "customCode" &&
              node?.type.name !== "jsonnet" && (
                <>
                  <button
                    className="courier-w-8 courier-h-8 courier-flex courier-items-center courier-justify-center courier-text-[#171717] dark:courier-text-white dark:hover:courier-bg-secondary"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                    }}
                    onClick={onActionClick("removeFormatting")}
                    // Focused by the email editor's Tab handler, not the page's tab order.
                    tabIndex={-1}
                    aria-label={BLOCK_ACTION_LABELS.removeFormatting}
                    data-block-action="removeFormatting"
                  >
                    <RemoveFormattingIcon color="currentColor" />
                  </button>
                  <Divider className="!courier-my-0" />
                </>
              )}
            <button
              className="courier-w-8 courier-h-8 courier-flex courier-items-center courier-justify-center courier-text-[#171717] dark:courier-text-white dark:hover:courier-bg-secondary"
              onMouseDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
              }}
              onClick={onActionClick("duplicate")}
              // Focused by the email editor's Tab handler, not the page's tab order.
              tabIndex={-1}
              aria-label={BLOCK_ACTION_LABELS.duplicate}
              data-block-action="duplicate"
            >
              <DuplicateIcon color="currentColor" />
            </button>
            <Divider className="!courier-my-0" />
            <button
              className="courier-w-8 courier-h-8 courier-flex courier-items-center courier-justify-center courier-text-[#DC2626] dark:courier-text-red-500 dark:hover:courier-bg-secondary"
              onMouseDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
              }}
              onClick={onActionClick("delete")}
              // Focused by the email editor's Tab handler, not the page's tab order.
              tabIndex={-1}
              aria-label={BLOCK_ACTION_LABELS.delete}
              data-block-action="delete"
            >
              <BinIcon color="currentColor" />
            </button>
          </div>
        </div>

        {/* Bottom edge drag indicator */}
        {closestEdge === "bottom" && <DropIndicatorPlaceholder type={dragType} />}
        {closestEdge === "right" && (
          <DropIndicatorPlaceholder type={dragType} label={dragLabel} inline="after" />
        )}
      </NodeViewWrapper>
    );
  }
);
