import type { ElementalConditionExpression } from "./conditions.types";

export type Align = "left" | "center" | "right" | "full";
/**
 * The looks an action can ask for, and what `background_color` means for each: `button` is the
 * filled default and the color is its fill; `secondary` is outlined and the color is its
 * border and label; `tertiary` is underlined and the color is its rule and label; `link`
 * renders as inline text and takes no chrome.
 *
 * Inbox buttons used to encode outlined as `link` plus a white background, since `secondary`
 * was not accepted — see `inboxButtonStyle.ts` for the decode of templates saved that way.
 */
export type IActionButtonStyle = "button" | "secondary" | "tertiary" | "link";
export type TextStyle = "text" | "h1" | "h2" | "h3" | "subtext";

export interface IBorderConfig {
  enabled?: boolean;
  radius?: string;
  color?: string;
  size?: string;
}

export interface BorderConfig {
  enabled?: boolean;
  color?: string;
  radius?: number;
  size?: string;
}

export interface ElementalContent {
  version: "2022-01-01";
  // "strict" renders against { profile, data, tenant, ... }; absent = legacy { profile, ...data }.
  scope?: "strict";
  elements: ElementalNode[];
}

export type ElementalNode =
  | ElementalTextNode
  | ElementalMetaNode
  | ElementalChannelNode
  | ElementalImageNode
  | ElementalActionNode
  | ElementalDividerNode
  | ElementalGroupNode
  | ElementalColumnsNode
  | ElementalColumnNode
  | ElementalQuoteNode
  | ElementalHtmlNode
  | ElementalJsonnetNode
  | ElementalCommentNode
  | ElementalTextContentNode
  | ElementalListNode
  | ElementalListItemNode;

export interface ElementalListNode extends IsElementalNode {
  type: "list";
  list_type: "ordered" | "unordered";
  elements: ElementalListItemNode[];

  /** Allows bullets to be rendered using an image */
  imgSrc?: string;
  imgHref?: string;

  /** Padding (e.g., "10px" or "10px 20px") */
  padding?: string;

  /** CSS px value (e.g. "16px"). Applies to every item in the list */
  font_size?: string;
  /** CSS px value (e.g. "24px") or unitless multiplier (e.g. "1.5") */
  line_height?: string;
}

export interface ElementalListItemNode extends IsElementalNode {
  type: "list-item";
  background_color?: string;
  elements: (ElementalTextContentNode | ElementalListNode)[];
  locales?: ElementalLocales<{
    content?: string;
    elements?: ElementalTextContentNode[];
    _sourceHash?: string;
  }>;
}

export type ElementalTextNode = ElementalTextNodeWithContent | ElementalTextNodeWithElements;

export interface ElementalTextNodeWithElements extends IsElementalTextNode {
  elements: ElementalTextContentNode[];
}

export interface ElementalTextNodeWithContent extends IsElementalTextNode {
  content: string;
}

export interface IsElementalTextNode extends IsElementalNode {
  type: "text";
  align?: Align;
  text_style?: TextStyle;
  background_color?: string;
  format?: "markdown";
  padding?: string;
  border_color?: string;
  border_size?: string;
  /** CSS px value (e.g. "16px"). Overrides the `text_style` preset font size */
  font_size?: string;
  /** CSS px value (e.g. "24px") or unitless multiplier (e.g. "1.5") */
  line_height?: string;
  /**
   * @deprecated Legacy nested border format. Use flat `border_color` and `border_size` instead.
   * Kept for backward compatibility when reading old templates.
   */
  border?: IBorderConfig;
  locales?: ElementalLocales<{
    content?: string;
    elements?: ElementalTextContentNode[];
  }>;
}

export type ElementalTextContentNode =
  | ElementalStringTextContent
  | ElementalLinkTextContent
  | ElementalImageTextContent;

export interface IsElementalTextContent extends IsElementalNode {
  /** CSS color syntax */
  color?: string;
  /** CSS px value (e.g. "16px") applied to this run of text only */
  font_size?: string;
  /** CSS color behind this run's text (CSS color syntax), e.g. "#FFF59D" */
  background_color?: string;
  /**
   * @deprecated Use `background_color`. Never rendered; still read when a
   * template carries it, and saved back as `background_color`.
   */
  highlight?: string;
  bold?: boolean;
  italic?: boolean;
  strikethrough?: boolean;
  underline?: boolean;
}

export interface ElementalStringTextContent extends IsElementalTextContent {
  type: "string";
  content: string;
}

export interface ElementalLinkTextContent extends IsElementalTextContent {
  type: "link";
  content: string;
  href?: string;
  disable_tracking?: boolean;
}

export interface ElementalImageTextContent extends IsElementalTextContent {
  type: "img";
  src: string;
  href?: string;
  disable_tracking?: boolean;
  alt_text?: string;
  /** CSS width syntax */
  width?: string;
}

export interface ElementalMetaNode extends IsElementalNode {
  type: "meta";
  title?: string;
  image?: string;
  locales?: ElementalLocales<{
    title?: string;
  }>;
}

export interface ElementalChannelNode extends IsElementalNode {
  type: "channel";
  channel: string;
  elements?: ElementalNode[];
  /**
   * MS Teams only. "adaptive_card" sends the message as one Adaptive Card with real buttons;
   * missing or "text" sends markdown, with buttons as links.
   */
  message_format?: "text" | "adaptive_card";
  background_color?: string;
  content_body_color?: string;
  font_family?: string;
  /**
   * Document-level base font size. CSS px value (e.g. "16px").
   * Applies to the body tiers (text, quote, list, action label); heading and
   * subtext tiers keep their presets. Never overrides a block-level `font_size`.
   */
  font_size?: string;
  /**
   * Document-level line height applied to every tier unless a block sets its
   * own. CSS px value or unitless multiplier (e.g. "24px" or "1.5").
   */
  line_height?: string;
  /**
   * Document-level body padding — the frame around the content.
   * CSS padding shorthand, px only (e.g. "0 30px").
   * Left/right become the body gutter; top/bottom become body spacers.
   * When unset the renderer's effective default is "20px 30px" — the `line`
   * template's section gutter plus its no-logo/no-footer 20px top column and
   * bottom spacer.
   */
  padding?: string;
  raw?: {
    html?: string;
    transformers?: string[];
    subject?: string; // Alias for title, used in email channel
    title?: string; // Used for push and inbox channel titles
    text?: string; // Used for push channel body text
    [templateName: string]: unknown;
  };
  locales?: ElementalLocales<{
    elements?: ElementalNode[];
    raw?: { [templateName: string]: unknown };
  }>;
}

export interface ElementalImageNode extends IsElementalNode {
  type: "image";
  src: string;
  href?: string;
  align?: Align;
  alt_text?: string;
  /** Width in pixels (e.g., "50px") - MJML only supports pixel values */
  width?: string;
  /** Natural width of the image in pixels - used to convert between percentage (UI) and pixels (storage) */
  image_natural_width?: number;
  border_color?: string;
  border_size?: string;
  /**
   * @deprecated Legacy nested border format. Use flat `border_color` and `border_size` instead.
   * Kept for backward compatibility when reading old templates.
   */
  border?: IBorderConfig;
  locales?: ElementalLocales<{
    href?: string;
    src?: string;
  }>;
}

export interface ElementalActionNode extends IsElementalNode {
  type: "action";
  content: string;
  href: string;
  action_id?: string;
  style?: IActionButtonStyle;
  align?: Align;
  background_color?: string;
  /** Border radius in pixels */
  border_radius?: string;
  /** Border size in pixels (e.g., "1px") */
  border_size?: string;
  padding?: string;
  /**
   * Button label size. CSS px value (e.g. "18px").
   * Falls back to the document-level `font_size`, then the renderer's 14px.
   */
  font_size?: string;
  disable_tracking?: boolean;
  /** Text color for the action button (e.g., "#000000"). Used by Inbox to distinguish filled vs outlined styles. */
  color?: string;
  /**
   * @deprecated Legacy nested border format. Use flat `border_radius` and `border_size` instead.
   * Kept for backward compatibility when reading old templates.
   */
  border?: BorderConfig;
  locales?: ElementalLocales<{
    content?: string;
    href?: string;
  }>;
}

export interface ElementalDividerNode extends IsElementalNode {
  type: "divider";
  color?: string;
  /** Border width in pixels (e.g., "15px") */
  border_width?: string;
  /**
   * @deprecated Legacy width property. Use `border_width` instead.
   * Kept for backward compatibility when reading old templates.
   */
  width?: string;
  padding?: string;
}

export interface ElementalGroupNode extends IsElementalNode {
  type: "group";
  elements: ElementalNode[];
  border?: {
    color?: string;
    enabled?: boolean;
    size?: string;
    radius?: number;
  };
  padding?: string;
  background_color?: string;
  locales?: ElementalLocales<{
    elements?: ElementalNode[];
  }>;
}

/**
 * Represents a columns container node that arranges child column elements horizontally.
 * Used to create multi-column layouts in email templates.
 */
export interface ElementalColumnsNode extends IsElementalNode {
  /** Node type identifier */
  type: "columns";
  /** Array of column elements to be arranged horizontally */
  elements: ElementalColumnNode[];
  /** Background color for the columns container (e.g., "#ffffff", "transparent") */
  background_color?: string;
  /** Border color for the columns container (e.g., "#000000") */
  border_color?: string;
  /** Border radius for the columns container (e.g., "8px") */
  border_radius?: string;
  /** Border width for the columns container (e.g., "2px") */
  border_width?: string;
  /** Gap/spacing between columns (e.g., "10px") */
  gap?: string;
  /** Padding for the columns container (e.g., "10px 20px") */
  padding?: string;
  /** Vertical alignment of columns within the container */
  vertical_align?: "top" | "middle" | "bottom";
  /** Locale-specific overrides for elements */
  locales?: ElementalLocales<{
    elements?: ElementalColumnNode[];
  }>;
}

/**
 * Represents a single column within a columns container.
 * Contains elements that will be stacked vertically within the column.
 */
export interface ElementalColumnNode extends IsElementalNode {
  /** Node type identifier */
  type: "column";
  /** Array of elements to be stacked vertically within this column */
  elements: ElementalNode[];
  /** Background color for the column (e.g., "#ffffff", "transparent") */
  background_color?: string;
  /** Border color for the column (e.g., "#000000") */
  border_color?: string;
  /** Border radius for the column (e.g., "8px") */
  border_radius?: string;
  /** Border width for the column (e.g., "2px") */
  border_width?: string;
  /** Internal padding for the column content (e.g., "10px", "10px 20px") */
  padding?: string;
  /** Vertical alignment of content within this column */
  vertical_align?: "top" | "middle" | "bottom";
  /** Column width (e.g., "50%", "200px", "auto") */
  width?: string;
  /** Locale-specific overrides for elements */
  locales?: ElementalLocales<{
    elements?: ElementalNode[];
  }>;
}

export interface ElementalQuoteNode extends IsElementalNode {
  type: "quote";
  content: string;
  align?: Align;
  border_color?: string;
  background_color?: string;
  /** CSS px value (e.g. "16px"). Overrides the `text_style` preset font size */
  font_size?: string;
  /** CSS px value (e.g. "24px") or unitless multiplier (e.g. "1.5") */
  line_height?: string;
  text_style?: "text" | "h1" | "h2" | "h3" | "subtext";
  locales?: ElementalLocales<{
    content?: string;
  }>;
  /**
   * @deprecated Designer-only field that no render path reads, and that the
   * designer exposes no control for. Read on load so quotes stored before
   * C-19960 keep their frame in the editor; never emitted, so it is dropped on
   * the next save.
   */
  border_left_width?: number | string;
  /** @deprecated Designer-only field. Read-only, see `border_left_width` */
  padding_horizontal?: number | string;
  /** @deprecated Designer-only field. Read-only, see `border_left_width` */
  padding_vertical?: number | string;
}

export interface ElementalHtmlNode extends IsElementalNode {
  type: "html";
  content: string;
  locales?: ElementalLocales<{
    content?: string;
  }>;
}

/**
 * Raw Jsonnet that the backend evaluates into the provider's own payload shape
 * (Slack Block Kit, MS Teams Adaptive Card). Never rendered by the designer — see JsonnetComponent.
 */
export interface ElementalJsonnetNode extends IsElementalNode {
  type: "jsonnet";
  template: string;
  /**
   * The v2 locale API rejects locale overrides on jsonnet elements
   * (`noLocaleTypes` in the backend's notification-template schema), so nothing
   * writes this. Declared to match the backend type and to survive round-trips.
   */
  locales?: {
    [locale: string]: string;
  };
}

export interface ElementalCommentNode extends IsElementalNode {
  type: "comment";
  comment?: string;
  object?: unknown;
}

interface IsElementalNode {
  type: string;
  channels?: string[];
  ref?: string;
  if?: string | ElementalConditionExpression;
  loop?: string;
  data?: Record<string, unknown>;
}

export interface ElementalLocales<T extends object> {
  [locale: string]: T;
}

export type ElementalIR = ElementalNodeIR[];

export type ElementalNodeIR = WithIRMetadata<ElementalNode>;

/** Recursively augments the passed type and its children with the fields supplied after &  */
export type WithIRMetadata<T extends IsElementalNode> = {
  [K in keyof T]: T[K] extends IsElementalNode[] ? WithIRMetadata<T[K][number]>[] : T[K];
} & {
  index: number;
  visible: boolean;
};
