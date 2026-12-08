import { flushAllPendingUpdates, flushFunctionsAtom, templateEditorContentAtom } from "../store";
import type { ElementalContent } from "@/types/elemental.types";
import { useStore } from "jotai";
import { useCallback } from "react";

/**
 * Returns a function that writes every edit still waiting in an editor's
 * debounce (email body and subject, sidebar forms) into the template content
 * now, and returns that content. Hosts call it before leaving the editor, so an
 * edit typed just before leaving reaches their save.
 */
export function useFlushPendingEdits(): () => ElementalContent | null {
  const store = useStore();
  return useCallback(() => {
    flushAllPendingUpdates(store.get(flushFunctionsAtom));
    return store.get(templateEditorContentAtom) ?? null;
  }, [store]);
}
