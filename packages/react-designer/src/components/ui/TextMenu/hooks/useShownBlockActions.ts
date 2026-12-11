import type { Editor } from "@tiptap/react";
import { useEffect, useState } from "react";
import {
  type BlockActionKey,
  getShownBlockActions,
} from "@/components/ui/SortableItemWrapper/blockActions";

const sameActions = (a: BlockActionKey[], b: BlockActionKey[]) =>
  a.length === b.length && a.every((key, i) => key === b[i]);

/**
 * The actions the block's own panel is showing right now, so the toolbar
 * offers an action only where the panel does (which depends on the block type
 * and the channel's styles). Read after each transaction has been rendered: a
 * block's panel shows once the block's selected state reaches the page.
 */
export const useShownBlockActions = (editor: Editor, blockId: string | undefined) => {
  const [shown, setShown] = useState<BlockActionKey[]>([]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const check = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (editor.isDestroyed) return;
        const next = getShownBlockActions(editor, blockId);
        setShown((previous) => (sameActions(previous, next) ? previous : next));
      }, 0);
    };
    check();
    editor.on("transaction", check);
    return () => {
      clearTimeout(timer);
      editor.off("transaction", check);
    };
  }, [editor, blockId]);

  return shown;
};
