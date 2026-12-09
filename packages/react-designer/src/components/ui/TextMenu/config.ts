export type TextMenuItemState = "enabled" | "disabled" | "hidden";

export interface TextMenuItem {
  state: TextMenuItemState;
  /** Tooltip shown instead of the item's name while it is disabled, saying why. */
  reason?: string;
}

export interface ConditionalRule {
  id: string;
  trigger: {
    type: "node";
    name: string;
    active: boolean;
  };
  conditions: {
    activeItems: Array<keyof TextMenuConfig>;
  };
  action: {
    type: "toggle_off";
    targets: Array<keyof TextMenuConfig>;
  };
}

export interface TextMenuConfig {
  contentType?: TextMenuItem;
  bold?: TextMenuItem;
  italic?: TextMenuItem;
  underline?: TextMenuItem;
  strike?: TextMenuItem;
  textColor?: TextMenuItem;
  /** Background color behind the selected run (Elemental `background_color`). Email only. */
  backgroundColor?: TextMenuItem;
  fontSize?: TextMenuItem;
  alignLeft?: TextMenuItem;
  alignCenter?: TextMenuItem;
  alignRight?: TextMenuItem;
  alignJustify?: TextMenuItem;
  quote?: TextMenuItem;
  orderedList?: TextMenuItem;
  unorderedList?: TextMenuItem;
  link?: TextMenuItem;
  variable?: TextMenuItem;
  conditionalRules?: ConditionalRule[];
}

export const defaultTextMenuConfig: TextMenuConfig = {
  contentType: { state: "enabled" },
  bold: { state: "enabled" },
  italic: { state: "enabled" },
  underline: { state: "enabled" },
  strike: { state: "enabled" },
  textColor: { state: "enabled" },
  backgroundColor: { state: "enabled" },
  fontSize: { state: "enabled" },
  alignLeft: { state: "enabled" },
  alignCenter: { state: "enabled" },
  alignRight: { state: "enabled" },
  alignJustify: { state: "enabled" },
  quote: { state: "enabled" },
  orderedList: { state: "enabled" },
  unorderedList: { state: "enabled" },
  link: { state: "enabled" },
  variable: { state: "enabled" },
};

export const getTextMenuConfigForNode = (
  nodeName: string,
  hasTextSelection: boolean = false
): TextMenuConfig => {
  const isTextNode = ["paragraph", "heading", "blockquote"].includes(nodeName);

  if (isTextNode && hasTextSelection) {
    // When there's a text selection in a text node
    // Blockquotes render as italic in email (from <blockquote> default styling),
    // so hide the italic toggle to avoid user confusion.
    const isBlockquote = nodeName === "blockquote";
    return {
      contentType: { state: "enabled" },
      bold: { state: "enabled" },
      italic: { state: isBlockquote ? "hidden" : "enabled" },
      underline: { state: "enabled" },
      strike: { state: "enabled" },
      textColor: { state: "enabled" },
      // A quote saves as markdown, which has no background color, so one
      // set there would be lost on save.
      backgroundColor: { state: isBlockquote ? "hidden" : "enabled" },
      // Per-run sizing only makes sense against a selection
      fontSize: { state: "enabled" },
      alignLeft: { state: "hidden" },
      alignCenter: { state: "hidden" },
      alignRight: { state: "hidden" },
      alignJustify: { state: "hidden" },
      quote: { state: "hidden" },
      orderedList: { state: "hidden" },
      unorderedList: { state: "hidden" },
      link: { state: "enabled" },
      variable: { state: "enabled" },
    };
  }

  if (isTextNode && !hasTextSelection) {
    // When a text node is selected but no text selection
    return {
      contentType: { state: "enabled" },
      bold: { state: "hidden" },
      italic: { state: "hidden" },
      underline: { state: "hidden" },
      strike: { state: "hidden" },
      textColor: { state: "hidden" },
      backgroundColor: { state: "hidden" },
      fontSize: { state: "hidden" },
      alignLeft: { state: "enabled" },
      alignCenter: { state: "enabled" },
      alignRight: { state: "enabled" },
      alignJustify: { state: "enabled" },
      quote: { state: "enabled" },
      orderedList: { state: "enabled" },
      unorderedList: { state: "enabled" },
      link: { state: "hidden" },
      variable: { state: "enabled" },
    };
  }

  switch (nodeName) {
    case "list":
      return {
        contentType: { state: "hidden" }, // No content type conversion
        bold: { state: hasTextSelection ? "enabled" : "hidden" },
        italic: { state: hasTextSelection ? "enabled" : "hidden" },
        underline: { state: hasTextSelection ? "enabled" : "hidden" },
        strike: { state: hasTextSelection ? "enabled" : "hidden" },
        textColor: { state: hasTextSelection ? "enabled" : "hidden" },
        backgroundColor: { state: hasTextSelection ? "enabled" : "hidden" },
        fontSize: { state: hasTextSelection ? "enabled" : "hidden" },
        alignLeft: { state: "enabled" },
        alignCenter: { state: "enabled" },
        alignRight: { state: "enabled" },
        alignJustify: { state: "enabled" },
        quote: { state: "hidden" }, // Can't convert list to blockquote
        orderedList: { state: "enabled" }, // Toggle between list types
        unorderedList: { state: "enabled" }, // Toggle between list types
        link: { state: hasTextSelection ? "enabled" : "hidden" },
        variable: { state: "enabled" },
      };
    case "button":
      return {
        bold: { state: "hidden" },
        italic: { state: "hidden" },
        underline: { state: "hidden" },
        strike: { state: "hidden" },
        textColor: { state: "hidden" },
        backgroundColor: { state: "hidden" },
        fontSize: { state: "hidden" },
      };
    default:
      return {
        contentType: { state: "hidden" },
        bold: { state: "hidden" },
        italic: { state: "hidden" },
        underline: { state: "hidden" },
        strike: { state: "hidden" },
        textColor: { state: "hidden" },
        backgroundColor: { state: "hidden" },
        fontSize: { state: "hidden" },
        alignLeft: { state: "hidden" },
        alignCenter: { state: "hidden" },
        alignRight: { state: "hidden" },
        alignJustify: { state: "hidden" },
        quote: { state: "hidden" },
        orderedList: { state: "hidden" },
        unorderedList: { state: "hidden" },
        link: { state: "hidden" },
        variable: { state: "hidden" },
      };
  }
};
