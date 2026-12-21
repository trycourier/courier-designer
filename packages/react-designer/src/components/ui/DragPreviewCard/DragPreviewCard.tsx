import { GripVertical } from "lucide-react";
import type { FC } from "react";
import {
  BlockquoteBlock,
  ButtonBlock,
  ColumnBlock,
  DividerBlock,
  HTMLBlock,
  HeadingBlock,
  ImageBlock,
  JsonnetBlock,
  ListBlock,
  SpacerBlock,
  TextBlock,
} from "../Blocks";

/** The sidebar's block, by the drag type a canvas block reports. */
const BLOCKS: Record<string, FC<{ draggable?: boolean }>> = {
  text: TextBlock,
  heading: HeadingBlock,
  image: ImageBlock,
  divider: DividerBlock,
  spacer: SpacerBlock,
  button: ButtonBlock,
  customCode: HTMLBlock,
  jsonnet: JsonnetBlock,
  column: ColumnBlock,
  list: ListBlock,
  blockquote: BlockquoteBlock,
};

/**
 * What follows the pointer while a canvas block is dragged: the block's sidebar entry
 * (icon and name) on a white raised card with a grip. It is drawn outside the editor's
 * theme, so it keeps the light look in both themes.
 */
export const DragPreviewCard = ({ type }: { type: string }) => {
  const Block = BLOCKS[type] ?? TextBlock;
  return (
    <div
      className="courier-drag-preview-card courier-inline-flex courier-items-center courier-gap-2 courier-rounded-xl courier-border courier-border-solid courier-border-neutral-200 courier-bg-white courier-py-2 courier-pl-2 courier-pr-4 courier-text-neutral-900 courier-shadow-lg"
      data-drag-type={type}
      // Its own compositing layer: Chrome otherwise snapshots the card onto an opaque
      // box, showing square white corners behind the rounded ones.
      style={{ transform: "translateZ(0)" }}
    >
      <GripVertical className="courier-h-4 courier-w-4 courier-shrink-0 courier-text-neutral-400" />
      <Block draggable />
    </div>
  );
};
