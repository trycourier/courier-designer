/**
 * Shortcut hints the text toolbar shows. Each must be one the editor really binds
 * (shortcuts.test.ts checks it); a control without a working shortcut shows none.
 */
export const TEXT_MENU_SHORTCUTS = {
  bold: ["Mod", "B"],
  italic: ["Mod", "I"],
  underline: ["Mod", "U"],
  strike: ["Mod", "Shift", "S"],
  // Typed, not a chord: Mod+V is paste.
  variable: ["{{"],
} satisfies Record<string, string[]>;
