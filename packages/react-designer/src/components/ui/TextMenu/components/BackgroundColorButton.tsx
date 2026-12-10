import { memo, useCallback, useRef, useState } from "react";
import { useAtomValue } from "jotai";
import { Highlighter } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui-kit/Popover";
import { ColorPicker } from "@/components/ui-kit/InputColor/ColorPicker";
import { emailFormattingEnabledAtom } from "@/components/TemplateEditor/store";
import { BACKGROUND_COLOR_REQUIRES_EMAIL_FORMATTING } from "@/components/extensions/TextBackgroundColor";
import { useBrandColorResolver } from "@/lib/utils/brandColors";
import { Tooltip } from "../../Tooltip";
import { TOOLBAR_FOCUS_RING } from "../../toolbarFocusRing";

/**
 * Which side of the toolbar the picker opens on: away from the text being
 * colored. The bubble toolbar sits above the selection (`placement: "top"`) and
 * only flips below it when there's no room, so the picker follows it.
 */
const pickerSide = (trigger: HTMLElement | null): "top" | "bottom" =>
  trigger?.closest("[data-placement]")?.getAttribute("data-placement")?.startsWith("bottom")
    ? "bottom"
    : "top";

/** Light tints that keep dark body text readable on top of them. */
export const BACKGROUND_COLOR_PRESET_COLORS = [
  "#FFF59D", // yellow
  "#FFE0B2", // orange
  "#F8BBD0", // pink
  "#E1BEE7", // purple
  "#BBDEFB", // blue
  "#B2EBF2", // cyan
  "#C8E6C9", // green
  "#E0E0E0", // gray
];

const NONE = "transparent";

/**
 * The bar under the icon, filled with the chosen color. A faint mid-gray inset
 * outline keeps white, near-black and "none" (an empty bar) visible on both the
 * light and the dark toolbar.
 */
const ColorBar = ({ color }: { color: string | undefined }) => (
  <span
    aria-hidden="true"
    data-testid="color-bar"
    className="courier-block courier-h-[3px] courier-w-[14px] courier-rounded-[1px]"
    style={{
      backgroundColor: color || "transparent",
      boxShadow: "inset 0 0 0 1px rgba(128, 128, 128, 0.5)",
    }}
  />
);

interface BackgroundColorButtonProps {
  backgroundColor: string | undefined;
  /** Receives a literal CSS color, or `null` to remove the background color. */
  onChange: (color: string | null) => void;
  /** Receives the picker's content element, which portals outside the toolbar. */
  popoverRef?: (element: HTMLElement | null) => void;
}

/**
 * "Background color": the color behind the selected run (Elemental `background_color`
 * on a `string` or `link` element). Sits next to Text color and works the same way from the
 * keyboard: Enter, Space or ArrowDown opens the picker with focus inside it, and
 * picking a swatch or "none" closes it and returns focus here.
 *
 * Gated by `emailFormattingEnabled` like the per-run font size, while
 * {@link BACKGROUND_COLOR_REQUIRES_EMAIL_FORMATTING} is true.
 */
export const BackgroundColorButton = memo(
  ({ backgroundColor, onChange, popoverRef }: BackgroundColorButtonProps) => {
    const emailFormattingEnabled = useAtomValue(emailFormattingEnabledAtom);
    const resolveColor = useBrandColorResolver();
    const containerRef = useRef<HTMLDivElement>(null);
    const [open, setOpen] = useState(false);
    const [side, setSide] = useState<"top" | "bottom">("top");
    const handleOpenChange = useCallback((next: boolean) => {
      if (next) setSide(pickerSide(containerRef.current));
      setOpen(next);
    }, []);
    // Opened from the keyboard, focus goes into the picker. Opened with the
    // pointer, it stays in the editor so the selection stays visible.
    const openedWithKeyboard = useRef(false);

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

    const handleChange = useCallback(
      (color: string) => {
        if (!color || color === NONE) {
          onChange(null);
          return;
        }
        // The renderer only keeps a literal color here, so a brand swatch is
        // stored as the hex it stands for today.
        onChange(resolveColor(color));
      },
      [onChange, resolveColor]
    );

    if (BACKGROUND_COLOR_REQUIRES_EMAIL_FORMATTING && !emailFormattingEnabled) return null;

    return (
      <div ref={containerRef}>
        <Popover open={open} onOpenChange={handleOpenChange}>
          <Tooltip title="Background color">
            <PopoverTrigger asChild>
              <button
                type="button"
                aria-label="Background color"
                data-testid="text-menu-background-color"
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
                {/* A highlighter over a bar of the current background color, like a doc
                    editor's highlight button. The marker keeps the toolbar's own
                    color, so it reads the same whatever color is picked. */}
                <span
                  className="courier-flex courier-flex-col courier-items-center courier-gap-[1px]"
                  data-testid="background-color-icon"
                >
                  <Highlighter
                    strokeWidth={1.5}
                    className="courier-w-[14px] courier-h-[14px]"
                    aria-hidden="true"
                  />
                  <ColorBar color={backgroundColor} />
                </span>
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
              color={backgroundColor || NONE}
              onChange={handleChange}
              presetColors={BACKGROUND_COLOR_PRESET_COLORS}
              defaultValue={NONE}
              defaultLabel="none"
              // Closing hands focus back to this trigger, still in the toolbar.
              onKeyboardPick={() => setOpen(false)}
            />
          </PopoverContent>
        </Popover>
      </div>
    );
  }
);

BackgroundColorButton.displayName = "BackgroundColorButton";
