export interface Theme {
  colorScheme?: "light" | "dark";
  background?: string;
  foreground?: string;
  muted?: string;
  mutedForeground?: string;
  popover?: string;
  popoverForeground?: string;
  border?: string;
  input?: string;
  card?: string;
  cardForeground?: string;
  primary?: string;
  primaryForeground?: string;
  secondary?: string;
  secondaryForeground?: string;
  accent?: string;
  accentForeground?: string;
  destructive?: string;
  destructiveForeground?: string;
  /** Non-blocking issues: icons and accents, never a fill. */
  warning?: string;
  ring?: string;
  radius?: string;
}

export const defaultTheme: Theme = {
  colorScheme: "light",
  background: "#ffffff",
  foreground: "#18181b",
  muted: "#e4e4e7",
  mutedForeground: "#71717a",
  popover: "#ffffff",
  popoverForeground: "#18181b",
  border: "#e4e4e7",
  input: "#e4e4e7",
  card: "#f4f4f5",
  cardForeground: "#18181b",
  primary: "#ffffff",
  primaryForeground: "#52525b",
  secondary: "#f4f4f5",
  secondaryForeground: "#18181b",
  accent: "#eff6ff",
  accentForeground: "#2563eb",
  destructive: "#ef4444",
  destructiveForeground: "#ffffff",
  warning: "#d97706",
  ring: "#a1a1aa",
  radius: "8px",
};

export const lightTheme: Theme = {
  ...defaultTheme,
};

export const darkTheme: Theme = {
  ...defaultTheme,
  colorScheme: "dark",
  background: "#18181b",
  foreground: "#fafafa",
  muted: "#3f3f46",
  mutedForeground: "#a1a1aa",
  popover: "#18181b",
  popoverForeground: "#fafafa",
  border: "#2e2e33",
  input: "#2e2e33",
  card: "#09090b",
  cardForeground: "#fafafa",
  primary: "#18181b",
  primaryForeground: "#fafafa",
  secondary: "#27272a",
  secondaryForeground: "#e4e4e7",
  accent: "#1e3a8a",
  accentForeground: "#bfdbfe",
  destructive: "#f87171",
  destructiveForeground: "#ffffff",
  warning: "#fbbf24",
  ring: "#71717a",
};
