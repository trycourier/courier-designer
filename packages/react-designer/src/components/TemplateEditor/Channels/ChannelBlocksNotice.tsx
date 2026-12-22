import { CHANNELS, type ChannelType } from "@/channels";
import { channelBlocks } from "@/lib/utils/updateElemental";
import { useAtomValue } from "jotai";
import { templateEditorContentAtom } from "../store";

const channelLabel = (channel: ChannelType) =>
  CHANNELS.find((c) => c.value === channel)?.label ?? channel;

const blockCount = (count: number, channel: ChannelType) =>
  `${count} ${channel === "email" || channel === "push" ? channel : channelLabel(channel)} blocks`;

/** What removing a channel with more than one block deletes; undefined for the usual single block. */
export const useRemovesSeveralBlocks = (channel: ChannelType): string | undefined => {
  const count = channelBlocks(useAtomValue(templateEditorContentAtom), channel).length;
  if (count < 2) return undefined;
  const all = count === 2 ? "both" : `all ${count}`;
  return `This template has ${blockCount(count, channel)}. Removing ${channelLabel(channel)} deletes ${all}.`;
};

/** The API can store several blocks for one channel; the editor shows and saves only the first. */
export const ChannelBlocksNotice = ({ channel }: { channel: ChannelType }) => {
  const blocks = channelBlocks(useAtomValue(templateEditorContentAtom), channel);
  if (blocks.length < 2) return null;

  const condition = blocks[0].if;

  return (
    <div
      role="status"
      className="courier-flex-shrink-0 courier-border-b courier-border-border courier-bg-secondary courier-px-4 courier-py-2 courier-text-sm courier-text-foreground courier-break-words"
    >
      This template has {blockCount(blocks.length, channel)}. You&apos;re editing the first one
      {typeof condition === "string" && condition && (
        <>
          {" "}
          (shown when <code>{condition}</code>)
        </>
      )}
      {typeof condition === "object" && condition && " (shown when its conditions match)"}. The
      others were added through the API, and edits here don&apos;t change them.
    </div>
  );
};
