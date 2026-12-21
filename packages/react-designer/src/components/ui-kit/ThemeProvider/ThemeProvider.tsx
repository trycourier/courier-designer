import { cn } from "@/lib";
import { contrastRatio, parseCssColor } from "@/lib/utils/colorContrast";
import type { ReactNode } from "react";
import { forwardRef, useContext } from "react";
import { ThemeContext } from "./ThemeContext";
import type { Theme } from "./ThemeProvider.types";
import { lightTheme, darkTheme } from "./ThemeProvider.types";

/** WCAG's minimum for UI components and large text. */
const MIN_BUTTON_CONTRAST = 3;

interface ThemeProviderProps {
  children: ReactNode;
  theme?: Theme | string;
  colorScheme?: "light" | "dark";
  className?: string;
}

export const ThemeProvider = forwardRef<HTMLDivElement, ThemeProviderProps>(
  ({ children, theme, colorScheme, className }, ref) => {
    const effectiveColorScheme = colorScheme ?? "light";
    const defaultTheme = effectiveColorScheme === "light" ? lightTheme : darkTheme;

    let themeContextProps: Theme | string = defaultTheme;
    if (theme) {
      themeContextProps = typeof theme === "string" ? theme : { ...defaultTheme, ...theme };
    }

    const cssVars =
      typeof theme === "string"
        ? {}
        : Object.entries(themeContextProps).reduce((acc, [key, value]) => {
            const kebabCase = key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
            return {
              ...acc,
              [`--${kebabCase}`]: value,
            };
          }, {});

    // Primary buttons draw foreground on background. A host pair that can't be read (the
    // docs' white background under the dark scheme) gets the pre-refresh blue instead.
    if (typeof theme === "object" && typeof themeContextProps === "object") {
      const fg = parseCssColor(themeContextProps.foreground);
      const bg = parseCssColor(themeContextProps.background);
      if (fg && bg && contrastRatio(bg, fg) < MIN_BUTTON_CONTRAST) {
        Object.assign(cssVars, {
          "--courier-button-primary": "#3b82f6",
          "--courier-button-primary-foreground": "#ffffff",
        });
      }
    }

    return (
      <ThemeContext.Provider value={typeof themeContextProps === "object" ? themeContextProps : {}}>
        <div
          style={cssVars}
          className={cn(
            "courier-flex courier-flex-col courier-relative",
            typeof theme === "string" ? theme : "",
            "theme-container",
            effectiveColorScheme === "dark" ? "dark courier-dark" : "",
            className
          )}
          ref={ref}
        >
          {children}
        </div>
      </ThemeContext.Provider>
    );
  }
);

export const useTheme = () => useContext(ThemeContext);
