import { isSelectionOnlyTransaction } from "@/components/extensions/Selection/selectionOnlyTransaction";
import type { Transaction } from "@tiptap/pm/state";
import type { Editor } from "@tiptap/react";
import { useCallback, useEffect, useRef } from "react";

/**
 * Returns whether an `update` carries a content change. A click only marks the
 * selected block (`isSelected`), which fires `update` too; re-converting then
 * would save a reshaped copy of untouched content.
 *
 * The transaction passed in is not enough: a host may debounce `onUpdate` and
 * pass only the last call, which is often the selection mark that followed a
 * keystroke. So real edits are also tracked from the editor's own transactions.
 */
export function useContentUpdateFilter(
  editor: Editor | null | undefined
): (transaction?: Transaction) => boolean {
  const editedRef = useRef(false);

  useEffect(() => {
    if (!editor) return;
    const onTransaction = ({ transaction }: { transaction: Transaction }) => {
      // `preventUpdate` marks content set from the stored template, not an edit.
      if (
        transaction.docChanged &&
        !transaction.getMeta("preventUpdate") &&
        !isSelectionOnlyTransaction(transaction)
      ) {
        editedRef.current = true;
      }
    };
    editor.on("transaction", onTransaction);
    return () => {
      editor.off("transaction", onTransaction);
    };
  }, [editor]);

  return useCallback((transaction?: Transaction) => {
    const handle = editedRef.current || !isSelectionOnlyTransaction(transaction);
    editedRef.current = false;
    return handle;
  }, []);
}
