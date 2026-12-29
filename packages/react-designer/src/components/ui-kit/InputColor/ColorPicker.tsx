import { useCallback, useEffect, useRef, useState } from "react";
import { useAtomValue } from "jotai";
import { cn } from "@/lib/utils";
import { Input } from "../Input";
import { Divider } from "../Divider";
import { getTransparentBgImage } from "./InputColor";
import { CircleX, Check } from "lucide-react";
import { brandColorsAtom, brandColorMapAtom } from "@/components/Providers/store";
import { isBrandColorRef, getBrandColorLabel, resolveBrandColor } from "@/lib/utils/brandColors";

interface ColorPickerProps {
  color: string;
  onChange: (color: string) => void;
  className?: string;
  presetColors: string[];
  defaultValue?: string;
  defaultLabel?: string;
  /**
   * Called after a swatch or the reset button is chosen with Enter or Space,
   * so a host popover can close and hand focus back. A pointer pick leaves the
   * picker open, as before.
   */
  onKeyboardPick?: () => void;
}

const isValidHex = (color: string) => {
  return color === "transparent" || /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/.test(color);
};

export const ColorPicker = ({
  color,
  onChange,
  className,
  presetColors,
  defaultValue = "transparent",
  defaultLabel,
  onKeyboardPick,
}: ColorPickerProps) => {
  const brandColors = useAtomValue(brandColorsAtom);
  const brandColorMap = useAtomValue(brandColorMapAtom);

  const resolvedColor = resolveBrandColor(color, brandColorMap);
  const isBrandRef = isBrandColorRef(color);
  const brandLabel = getBrandColorLabel(color);

  const displayDefault = defaultLabel && color === defaultValue;
  const [hsv, setHsv] = useState(() =>
    hexToHsv(isValidHex(resolvedColor) ? resolvedColor : "#000000")
  );
  const [inputValue, setInputValue] = useState(
    displayDefault ? defaultLabel : brandLabel || resolvedColor
  );
  const gradientRef = useRef<HTMLDivElement>(null);
  const hueRef = useRef<HTMLDivElement>(null);
  const isDragging = useRef<"gradient" | "hue" | null>(null);
  const isInternalChange = useRef(false);
  const isInputFocused = useRef(false);
  // Whether the last press on a picker button came from Enter or Space. A
  // click event alone can't tell: browsers disagree on its `detail` then.
  const pressedWithKeyboard = useRef(false);
  const isKeyboardClick = () => pressedWithKeyboard.current;
  const trackPress = {
    onKeyDown: (event: React.KeyboardEvent) => {
      if (event.key === "Enter" || event.key === " ") pressedWithKeyboard.current = true;
    },
    onPointerDown: () => {
      pressedWithKeyboard.current = false;
    },
    // A press on a button must not take focus from the editor: getting it back
    // counts as focus leaving a host popover, which closed on the first pick.
    onMouseDown: (event: React.MouseEvent) => {
      if ((event.target as Element).closest("button")) event.preventDefault();
    },
  };

  const showReset = color !== defaultValue;
  const isDarkMode =
    typeof document !== "undefined" &&
    (document.documentElement.classList.contains("dark") ||
      document.body.classList.contains("dark"));

  const updateColor = useCallback(
    (newHsv: typeof hsv) => {
      isInternalChange.current = true;
      const newColor = hsvToHex(newHsv);
      setInputValue(newColor);
      onChange(newColor);
      isInternalChange.current = false;
    },
    [onChange]
  );

  const handleMouseDown = (type: "gradient" | "hue") => (e: React.MouseEvent) => {
    e.preventDefault();
    isDragging.current = type;
    handleMouseMove(e);
  };

  const handleMouseMove = useCallback(
    (e: MouseEvent | React.MouseEvent) => {
      if (!isDragging.current) return;

      if (isDragging.current === "gradient" && gradientRef.current) {
        const rect = gradientRef.current.getBoundingClientRect();
        const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
        const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
        const newHsv = { ...hsv, s: x * 100, v: (1 - y) * 100 };
        setHsv(newHsv);
        updateColor(newHsv);
      } else if (isDragging.current === "hue" && hueRef.current) {
        const rect = hueRef.current.getBoundingClientRect();
        const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
        const newHsv = { ...hsv, h: x * 360 };
        setHsv(newHsv);
        updateColor(newHsv);
      }
    },
    [hsv, updateColor]
  );

  const handleMouseUp = useCallback(() => {
    isDragging.current = null;
  }, []);

  useEffect(() => {
    if (isDragging.current) {
      window.addEventListener("mousemove", handleMouseMove);
      window.addEventListener("mouseup", handleMouseUp);
      return () => {
        window.removeEventListener("mousemove", handleMouseMove);
        window.removeEventListener("mouseup", handleMouseUp);
      };
    }
  }, [handleMouseMove, handleMouseUp]);

  useEffect(() => {
    if (!isInternalChange.current) {
      const resolved = resolveBrandColor(color, brandColorMap);
      setHsv(hexToHsv(isValidHex(resolved) ? resolved : "#000000"));
      if (!isInputFocused.current) {
        const label = getBrandColorLabel(color);
        setInputValue(defaultLabel && color === defaultValue ? defaultLabel : label || resolved);
      }
    }
  }, [color, defaultLabel, defaultValue, brandColorMap]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setInputValue(value);
    if (isValidHex(value)) {
      setHsv(hexToHsv(value));
    }
  };

  const handleInputFocus = () => {
    isInputFocused.current = true;
  };

  const commitInputValue = () => {
    if (isBrandRef) {
      return;
    }
    if (inputValue === "transparent" || (defaultLabel && inputValue === defaultLabel)) {
      return;
    }
    if (isBrandColorRef(color) && inputValue === getBrandColorLabel(color)) {
      return;
    }
    if (isValidHex(inputValue)) {
      const committed = hsvToHex(hexToHsv(inputValue));
      // Hex is case-insensitive: `#abcdef` for `#ABCDEF` is not a change, and
      // committing it would push a transaction for nothing.
      if (committed.toLowerCase() !== resolvedColor.toLowerCase()) {
        onChange(committed);
      }
      setInputValue(committed);
    } else {
      const label = getBrandColorLabel(color);
      setInputValue(
        defaultLabel && color === defaultValue
          ? defaultLabel
          : label || resolveBrandColor(color, brandColorMap)
      );
    }
  };

  const handleInputBlur = () => {
    isInputFocused.current = false;
    commitInputValue();
  };

  const handleInputKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      (e.target as HTMLInputElement).blur();
      onKeyboardPick?.();
    }
  };

  return (
    <div className={cn("w-full", className)} {...trackPress}>
      <div
        ref={gradientRef}
        className="courier-relative courier-h-[160px] courier-w-full courier-cursor-crosshair courier-rounded-lg"
        style={{
          backgroundColor: `hsl(${hsv.h}, 100%, 50%)`,
          backgroundImage:
            "linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, transparent)",
        }}
        onMouseDown={handleMouseDown("gradient")}
      >
        <div
          className="courier-absolute courier-h-3 courier-w-3 courier-translate-x-[-50%] courier-translate-y-[-50%] courier-rounded-full courier-border-2 courier-border-white"
          style={{
            left: `${hsv.s}%`,
            top: `${100 - hsv.v}%`,
          }}
        />
      </div>

      <div
        ref={hueRef}
        className="courier-relative courier-mt-2 courier-h-3 courier-w-full courier-cursor-pointer courier-rounded"
        style={{
          background: "linear-gradient(to right, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00)",
        }}
        onMouseDown={handleMouseDown("hue")}
      >
        <div
          className="courier-absolute courier-h-full courier-w-1 courier-translate-x-[-50%] courier-rounded courier-border courier-border-input courier-bg-background"
          style={{ left: `${(hsv.h / 360) * 100}%` }}
        />
      </div>

      <div className="courier-mt-3 courier-relative courier-flex courier-items-center">
        <Input
          value={inputValue}
          onChange={handleInputChange}
          onFocus={handleInputFocus}
          onBlur={handleInputBlur}
          onKeyDown={handleInputKeyDown}
          placeholder="#000000"
          aria-label="Hex color"
          className="courier-flex-1"
          readOnly={isBrandRef}
        />
        {showReset && (
          <button
            type="button"
            aria-label={defaultLabel ? `Reset to ${defaultLabel}` : "Reset color"}
            onClick={(event) => {
              event.preventDefault();
              if (isKeyboardClick()) onKeyboardPick?.();

              if (defaultValue === "transparent") {
                onChange("transparent");
                setInputValue(defaultLabel || "transparent");
                setHsv({ h: 0, s: 0, v: 0 });
                return;
              }

              if (isBrandColorRef(defaultValue)) {
                const resolvedDefault = resolveBrandColor(defaultValue, brandColorMap);
                const defaultHsv = hexToHsv(
                  isValidHex(resolvedDefault) ? resolvedDefault : "#000000"
                );
                setHsv(defaultHsv);
                setInputValue(getBrandColorLabel(defaultValue) || resolvedDefault);
                onChange(defaultValue);
                return;
              }

              if (isValidHex(defaultValue)) {
                const newHsv = hexToHsv(defaultValue);
                setHsv(newHsv);
                updateColor(newHsv);
                return;
              }

              onChange(defaultValue);
              setInputValue(defaultLabel || defaultValue);
            }}
            className="courier-absolute courier-right-3 courier-flex courier-cursor-pointer courier-items-center courier-justify-center courier-transition-colors"
          >
            <CircleX size={14} strokeWidth={1.25} />
          </button>
        )}
      </div>
      <div className="courier-flex courier-flex-col courier-gap-2 courier-mt-2">
        {brandColors.length > 0 && (
          <>
            <Divider />
            <p className="courier-mb-1.5 courier-text-xs courier-font-medium courier-uppercase courier-tracking-wider courier-text-muted-foreground">
              Brand colors
            </p>
            <div className="courier-flex courier-flex-wrap courier-gap-1">
              {brandColors.map((brandColor) => (
                <button
                  key={brandColor.ref}
                  type="button"
                  aria-label={getBrandColorLabel(brandColor.ref) || brandColor.hex}
                  aria-pressed={color === brandColor.ref}
                  className="courier-relative courier-h-5 courier-w-5 courier-rounded courier-border courier-border-input courier-shrink-0"
                  style={{ backgroundColor: brandColor.hex }}
                  onClick={(event) => {
                    event.preventDefault();
                    if (isKeyboardClick()) onKeyboardPick?.();
                    isInternalChange.current = true;
                    const newHsv = hexToHsv(brandColor.hex);
                    setHsv(newHsv);
                    setInputValue(getBrandColorLabel(brandColor.ref) || brandColor.hex);
                    onChange(brandColor.ref);
                    isInternalChange.current = false;
                  }}
                >
                  {color === brandColor.ref && (
                    <Check
                      size={12}
                      strokeWidth={2.5}
                      className="courier-absolute courier-inset-0 courier-m-auto courier-text-white courier-drop-shadow-[0_1px_1px_rgba(0,0,0,0.5)]"
                    />
                  )}
                </button>
              ))}
            </div>
          </>
        )}

        <Divider />

        <div className="courier-grid courier-grid-cols-7 courier-gap-1">
          {presetColors.map((presetColor) => (
            <button
              key={presetColor}
              type="button"
              aria-label={
                presetColor === "transparent" ? defaultLabel || "Transparent" : presetColor
              }
              className="courier-h-5 courier-w-5 courier-rounded courier-border courier-border-input courier-shrink-0"
              style={{
                backgroundColor: presetColor === "transparent" ? undefined : presetColor,
                backgroundImage:
                  presetColor === "transparent" ? getTransparentBgImage(isDarkMode) : undefined,
              }}
              onClick={(event) => {
                event.preventDefault();
                if (isKeyboardClick()) onKeyboardPick?.();
                if (presetColor === "transparent") {
                  onChange("transparent");
                  setInputValue(defaultLabel || "transparent");
                  setHsv({ h: 0, s: 0, v: 0 });
                  return;
                }
                const newHsv = hexToHsv(presetColor);
                setHsv(newHsv);
                updateColor(newHsv);
              }}
            />
          ))}
        </div>
      </div>
    </div>
  );
};

// Color conversion utilities
function hexToHsv(hex: string): { h: number; s: number; v: number } {
  if (hex === "transparent") {
    return { h: 0, s: 0, v: 0 };
  }

  let raw = hex.slice(1);
  if (raw.length === 3) {
    raw = raw[0] + raw[0] + raw[1] + raw[1] + raw[2] + raw[2];
  }

  const r = parseInt(raw.slice(0, 2), 16) / 255;
  const g = parseInt(raw.slice(2, 4), 16) / 255;
  const b = parseInt(raw.slice(4, 6), 16) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;

  let h = 0;
  const s = max === 0 ? 0 : d / max;
  const v = max;

  if (max !== min) {
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      case b:
        h = (r - g) / d + 4;
        break;
    }
    h /= 6;
  }

  return { h: h * 360, s: s * 100, v: v * 100 };
}

function hsvToHex({ h, s, v }: { h: number; s: number; v: number }): string {
  s /= 100;
  v /= 100;
  h = (h % 360) / 360;

  const f = (n: number) => {
    const k = (n + h * 6) % 6;
    return v - v * s * Math.max(0, Math.min(k, 4 - k, 1));
  };

  const r = Math.round(f(5) * 255);
  const g = Math.round(f(3) * 255);
  const b = Math.round(f(1) * 255);

  return `#${[r, g, b].map((x) => x.toString(16).padStart(2, "0")).join("")}`;
}
