import { TOOLBAR_FOCUS_RING } from "../../toolbarFocusRing";
import { memo, useCallback, useRef, useState } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui-kit/Popover";
import { ColorPicker } from "@/components/ui-kit/InputColor/ColorPicker";
import { DEFAULT_PRESET_COLORS } from "@/components/ui-kit/InputColor";
import { Tooltip } from "../../Tooltip";
import { useBrandColorResolver } from "@/lib/utils/brandColors";

/**
 * The letter "A" over a bar of the current text color, like a doc editor's
 * text color button. The letter keeps the toolbar's own color and only the bar
 * takes the picked color, so the icon never has to work out a readable letter
 * color against its own fill (the old filled circle did). With no color picked
 * the bar shows the toolbar's ink, the text's default color.
 */
const TextColorIcon = ({ color }: { color: string | undefined }) => (
  <span
    className="courier-flex courier-flex-col courier-items-center courier-gap-[1px]"
    data-testid="text-color-icon"
  >
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="courier-w-[14px] courier-h-[14px]"
      aria-hidden="true"
    >
      <path d="m6 20 6-16 6 16" />
      <path d="M8.25 14h7.5" />
    </svg>
    {/* A faint mid-gray inset outline keeps white and near-black colors
        visible on both the light and the dark toolbar. */}
    <span
      aria-hidden="true"
      data-testid="color-bar"
      className="courier-block courier-h-[3px] courier-w-[14px] courier-rounded-[1px]"
      style={{
        backgroundColor: color || "currentColor",
        boxShadow: "inset 0 0 0 1px rgba(128, 128, 128, 0.5)",
      }}
    />
  </span>
);

/**
 * Which side of the toolbar the picker opens on: away from the text being
 * colored. The bubble toolbar sits above the selection (`placement: "top"`) and
 * only flips below it when there's no room, so the picker follows it.
 */
const pickerSide = (trigger: HTMLElement | null): "top" | "bottom" =>
  trigger?.closest("[data-placement]")?.getAttribute("data-placement")?.startsWith("bottom")
    ? "bottom"
    : "top";

interface TextColorButtonProps {
  color: string | undefined;
  onChange: (color: string) => void;
  /** Receives the picker's content element, which portals outside the toolbar. */
  popoverRef?: (element: HTMLElement | null) => void;
}

export const TextColorButton = memo(({ color, onChange, popoverRef }: TextColorButtonProps) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const resolveColor = useBrandColorResolver();
  const resolvedColor = color ? resolveColor(color) : undefined;

  const findThemeContainer = useCallback(() => {
    let element = containerRef.current?.parentElement;
    while (element) {
      if (element.classList.contains("theme-container")) {
        return element;
      }
      element = element.parentElement;
    }
    return document.body;
  }, []);

  const [open, setOpen] = useState(false);
  const [side, setSide] = useState<"top" | "bottom">("top");
  const handleOpenChange = useCallback((next: boolean) => {
    if (next) setSide(pickerSide(containerRef.current));
    setOpen(next);
  }, []);
  // Opened from the keyboard, focus goes into the picker. Opened with the
  // pointer, it stays in the editor so the selection keeps its highlight.
  const openedWithKeyboard = useRef(false);

  return (
    <div ref={containerRef}>
      <Popover open={open} onOpenChange={handleOpenChange}>
        <Tooltip title="Text color">
          <PopoverTrigger asChild>
            <button
              type="button"
              aria-label="Text color"
              onPointerDown={() => {
                openedWithKeyboard.current = false;
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " " || e.key === "ArrowDown") {
                  openedWithKeyboard.current = true;
                }
              }}
              className={
                "courier-gap-1 courier-min-w-[2rem] courier-w-auto courier-inline-flex courier-items-center courier-justify-center courier-whitespace-nowrap courier-rounded-md courier-text-sm courier-font-medium courier-transition-colors focus-visible:courier-outline-none disabled:courier-pointer-events-none disabled:courier-opacity-50 hover:courier-bg-accent hover:courier-text-accent-foreground courier-h-8 courier-px-2 courier-text-neutral-600 dark:courier-text-neutral-300 " +
                TOOLBAR_FOCUS_RING
              }
              onMouseDown={(e) => e.preventDefault()}
            >
              <TextColorIcon color={resolvedColor} />
            </button>
          </PopoverTrigger>
        </Tooltip>
        <PopoverContent
          ref={popoverRef}
          side={side}
          portalProps={{
            container: typeof window !== "undefined" ? findThemeContainer() : undefined,
          }}
          className="courier-w-[230px]"
          onOpenAutoFocus={(e) => {
            if (!openedWithKeyboard.current) e.preventDefault();
          }}
        >
          <ColorPicker
            color={color || "transparent"}
            onChange={onChange}
            presetColors={DEFAULT_PRESET_COLORS}
            defaultValue="transparent"
            defaultLabel="default"
            // Closing hands focus back to this trigger, still in the toolbar.
            onKeyboardPick={() => setOpen(false)}
          />
        </PopoverContent>
      </Popover>
    </div>
  );
});

TextColorButton.displayName = "TextColorButton";
