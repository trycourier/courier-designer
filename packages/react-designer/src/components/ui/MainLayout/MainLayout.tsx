import { ThemeProvider } from "@/components/ui-kit";
import type { Theme } from "@/components/ui-kit/ThemeProvider/ThemeProvider.types";
import { cn } from "@/lib/utils";
import { forwardRef, useLayoutEffect, useRef, type HTMLAttributes, type Ref } from "react";
import { useAtomValue } from "jotai";
import { Toaster } from "sonner";
import { Loader } from "../Loader";
import { LayoutCoveredContext, useLoadingRenderer } from "./LoadingRenderer";
import { brandColorsAtom, renderToasterAtom } from "@/components/Providers/store";
import { brandColorsToCSSVars } from "@/lib/utils/brandColors";
import { isDraggingAtom } from "@/components/TemplateEditor/store";

export interface MainLayoutProps extends HTMLAttributes<HTMLDivElement> {
  theme?: Theme | string;
  children: React.ReactNode;
  isLoading?: boolean;
  /**
   * Start the loading overlay below the toolbar instead of covering it.
   *
   * Off by default, because during the editor's own load the toolbar has
   * nothing real to show — the title reads "Untitled", the brand and routing
   * dropdowns are empty and every button is enabled — so covering it is the
   * honest state.
   *
   * Turn it on for a gate held *after* the editor has loaded, where the toolbar
   * is populated and the overlay would otherwise take away the very control the
   * user just used (the brand selector being the case in point).
   */
  preserveHeaderWhileLoading?: boolean;
  SideBar?: React.ReactNode;
  Header?: React.ReactNode;
  colorScheme?: "light" | "dark";
  readOnly?: boolean;
}

const BrandColorVarsWrapper = ({
  children,
  className: _className,
  readOnly,
  layoutRef,
  ...rest
}: {
  children: React.ReactNode;
  className?: string;
  readOnly?: boolean;
  layoutRef?: Ref<HTMLDivElement>;
} & Record<string, unknown>) => {
  const brandColors = useAtomValue(brandColorsAtom);
  const cssVars = brandColorsToCSSVars(brandColors);
  // While a block is dragged the canvas frames every block (styles.css).
  const isDragging = useAtomValue(isDraggingAtom);

  return (
    <div
      {...Object.fromEntries(
        Object.entries(rest).filter(([key]) => key !== "variables" && key !== "brandEditor")
      )}
      ref={layoutRef}
      className={cn("courier-main-layout", readOnly && "courier-editor-readonly")}
      data-dragging={isDragging || undefined}
      style={cssVars as React.CSSProperties}
    >
      {children}
    </div>
  );
};

export const MainLayout = forwardRef<HTMLDivElement, MainLayoutProps>(
  (
    {
      theme,
      children,
      isLoading,
      preserveHeaderWhileLoading,
      Header,
      colorScheme,
      className,
      readOnly,
      ...rest
    },
    ref
  ) => {
    const showToaster = useAtomValue(renderToasterAtom);
    const renderLoading = useLoadingRenderer();
    const coversHeader = !(Header && preserveHeaderWhileLoading);
    const covered = Boolean(isLoading) && coversHeader;
    const layoutRef = useRef<HTMLDivElement>(null);

    // Nothing behind a full cover is real yet: keep it out of reach of the
    // keyboard too (Tab, a focused editor), not just the pointer. Toasts stay live.
    useLayoutEffect(() => {
      const root = layoutRef.current;
      if (!covered || !root) return undefined;
      const apply = () => {
        for (const child of Array.from(root.children)) {
          if (!child.matches(".courier-editor-loading, section[aria-live]")) {
            child.setAttribute("inert", "");
          }
        }
      };
      apply();
      const observer = new MutationObserver(apply);
      observer.observe(root, { childList: true });
      return () => {
        observer.disconnect();
        for (const child of Array.from(root.children)) child.removeAttribute("inert");
      };
    }, [covered]);

    return (
      <ThemeProvider theme={theme} ref={ref} colorScheme={colorScheme} className={className}>
        <BrandColorVarsWrapper
          readOnly={readOnly}
          layoutRef={layoutRef}
          aria-busy={covered || undefined}
          {...rest}
        >
          {Header && (
            <div className="courier-main-header courier-flex courier-flex-row courier-h-12 courier-flex-shrink-0 courier-w-full courier-bg-primary courier-border-b courier-px-3 courier-items-center courier-gap-4 courier-self-stretch dark:courier-bg-background">
              {Header}
            </div>
          )}
          {isLoading && (
            <div
              className={cn(
                "courier-editor-loading",
                !coversHeader && "courier-editor-loading-below-header"
              )}
            >
              {renderLoading ? (
                renderLoading({ coversHeader: Boolean(Header) && coversHeader })
              ) : (
                <Loader />
              )}
            </div>
          )}
          {showToaster && (
            <Toaster
              position="top-center"
              expand
              visibleToasts={2}
              style={{
                position: "absolute",
                top: "10px",
                left: "50%",
                transform: "translateX(-50%)",
              }}
            />
          )}
          <LayoutCoveredContext.Provider value={covered}>{children}</LayoutCoveredContext.Provider>
        </BrandColorVarsWrapper>
      </ThemeProvider>
    );
  }
);
