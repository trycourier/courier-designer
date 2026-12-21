import { createContext, useContext, type ReactNode } from "react";
import type { ElementalIfCondition } from "@/types/conditions.types";

export interface BlockConditionsRenderProps {
  /** The block's `if`: undefined, a legacy expression string, or condition groups. */
  value: ElementalIfCondition | undefined;
  /** Writes `if` to the block; undefined removes it. */
  onChange: (value: ElementalIfCondition | undefined) => void;
  /** `data.*` and `profile.*` paths from the editor's variables. */
  suggestions: string[];
}

/** Replaces the body of the block sidebar's "Conditional rendering" section. */
export type RenderBlockConditions = (props: BlockConditionsRenderProps) => ReactNode;

export const BlockConditionsRendererContext = createContext<RenderBlockConditions | null>(null);

export const useBlockConditionsRenderer = () => useContext(BlockConditionsRendererContext);
