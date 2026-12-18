import type { Transaction } from "@tiptap/pm/state";
import { AttrStep } from "@tiptap/pm/transform";

/**
 * Whether a transaction only marks which block is selected (`updateSelectionState`).
 * That changes the doc, so the editor fires `update`, but not the content: a
 * channel that re-converts on it would save a reshaped copy of untouched content.
 */
export const isSelectionOnlyTransaction = (transaction?: Transaction | null): boolean =>
  !!transaction &&
  transaction.steps.length > 0 &&
  transaction.steps.every((step) => step instanceof AttrStep && step.attr === "isSelected");
