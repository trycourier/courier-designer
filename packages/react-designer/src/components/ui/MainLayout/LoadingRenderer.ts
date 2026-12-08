import { createContext, useContext, type ReactNode } from "react";

export interface LoadingRenderProps {
  /** The overlay covers the toolbar too, not just the area below it. */
  coversHeader: boolean;
}

/** Replaces the spinner inside the loading overlay, e.g. with a skeleton of the editor. */
export type RenderLoading = (props: LoadingRenderProps) => ReactNode;

export const LoadingRendererContext = createContext<RenderLoading | null>(null);

export const useLoadingRenderer = () => useContext(LoadingRendererContext);

/**
 * True while the loading overlay covers the whole editor, toolbar included.
 * Everything behind it is inert then, so a focus attempted meanwhile (the
 * editor's autofocus) is lost and has to be made again once it lifts.
 */
export const LayoutCoveredContext = createContext(false);

export const useLayoutCovered = () => useContext(LayoutCoveredContext);
