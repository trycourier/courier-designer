import { cn } from "@/lib";
import type { ReactNode } from "react";
import { forwardRef, useContext } from "react";
import { ThemeContext } from "./ThemeContext";
import type { Theme } from "./ThemeProvider.types";
import { lightTheme, darkTheme } from "./ThemeProvider.types";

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

    // A host that sets `primary` as a fill of its own (not the page background) keeps it on
    // primary buttons, as before the restyle; otherwise they use foreground on background.
    if (typeof theme === "object" && typeof themeContextProps === "object") {
      const { primary, primaryForeground, background } = themeContextProps;
      if (theme.primary && primary?.toLowerCase() !== background?.toLowerCase()) {
        Object.assign(cssVars, {
          "--courier-button-primary": primary,
          "--courier-button-primary-foreground": primaryForeground,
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
