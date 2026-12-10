import "@tiptap/extension-text-style";

import { Extension } from "@tiptap/core";
import { isCssColor, isTransparentColor } from "@/lib/utils/cssValues";

/**
 * Whether background color authoring waits for `emailFormattingEnabled`, like
 * the per-run text size. False: Courier's email rendering draws a run's
 * `background_color`, so every email editor offers the control. Set it back to
 * true to put it behind that prop again; the toolbar button and the email
 * editor's paste/command gate both read it.
 */
export const BACKGROUND_COLOR_REQUIRES_EMAIL_FORMATTING = false;

export interface TextBackgroundColorOptions {
  types: string[];
  /**
   * When false, nothing can *author* a background color: `setTextBackgroundColor` is refused and a
   * `background-color` on pasted HTML is discarded. Same gate, and same reason, as
   * {@link FontSizeOptions.enabled}: a background color already stored in the content
   * still loads and round-trips, because Elemental → Tiptap sets the attribute
   * directly rather than through `parseHTML`.
   */
  enabled: boolean;
}

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    textBackgroundColor: {
      /** Put a background color behind the selected run, e.g. "#FFF59D". Invalid values are ignored. */
      setTextBackgroundColor: (color: string) => ReturnType;
      /** Remove the selected run's background color. */
      unsetTextBackgroundColor: () => ReturnType;
    };
  }
}

/**
 * Per-run background color, stored as a `backgroundColor` attribute on the
 * `textStyle` mark (same shape as {@link Color} and {@link FontSize}). Maps to
 * `background_color` on
 * an Elemental `string` / `link` text-content element, which the email renderer
 * emits as `<span style="background-color:…">`.
 *
 * Only a single literal CSS color is accepted, since that is what the renderer
 * keeps; anything else (a brand ref, a value carrying `;`) would be dropped on send.
 */
export const TextBackgroundColor = Extension.create<TextBackgroundColorOptions>({
  name: "textBackgroundColor",

  addOptions() {
    return {
      types: ["textStyle"],
      enabled: true,
    };
  },

  addGlobalAttributes() {
    const { enabled } = this.options;

    return [
      {
        types: this.options.types,
        attributes: {
          backgroundColor: {
            default: null,
            parseHTML: (element) => {
              if (!enabled) {
                return null;
              }
              const value = element.style.backgroundColor?.replace(/['"]+/g, "").trim();
              // Google Docs and other sources put `transparent` on every span;
              // that is no background color, not one to store.
              return isCssColor(value) && !isTransparentColor(value) ? value : null;
            },
            renderHTML: (attributes) => {
              // Content loaded from Elemental isn't validated on the way in, so the
              // canvas only paints a value that is safe to put in a style.
              if (!isCssColor(attributes.backgroundColor)) {
                return {};
              }
              return {
                style: `background-color: ${attributes.backgroundColor.trim()}`,
                "data-background-color": "",
              };
            },
          },
        },
      },
    ];
  },

  addCommands() {
    return {
      setTextBackgroundColor:
        (color) =>
        ({ chain }) => {
          if (!this.options.enabled || !isCssColor(color)) {
            return false;
          }
          return chain().setMark("textStyle", { backgroundColor: color.trim() }).run();
        },
      unsetTextBackgroundColor:
        () =>
        ({ chain }) => {
          return chain()
            .setMark("textStyle", { backgroundColor: null })
            .removeEmptyTextStyle()
            .run();
        },
    };
  },
});
