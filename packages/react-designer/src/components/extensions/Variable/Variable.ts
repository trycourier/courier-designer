import { Extension, InputRule, Node } from "@tiptap/core";
import { ReactNodeViewRenderer } from "@tiptap/react";
import { Suggestion } from "@tiptap/suggestion";
import { Plugin, PluginKey, TextSelection } from "prosemirror-state";
import { Decoration, DecorationSet } from "prosemirror-view";
import { autoEditAttribute, CHIP_NODE_PRIORITY, enterOpensChip } from "../chipEditing";
import { handlebarsEscapePlugin } from "./handlebarsEscape";
import { suggestion } from "./suggestion";
import type { VariableNodeOptions, VariableOptions } from "./Variable.types";
import { VariableView } from "./VariableView";
import { initializeVariableStorage } from "./variable-storage.utils";

export const VariableNode = Node.create<VariableNodeOptions>({
  name: "variable",
  priority: CHIP_NODE_PRIORITY,
  group: "inline",
  inline: true,
  selectable: true,
  atom: true,

  addStorage() {
    return initializeVariableStorage();
  },

  addAttributes() {
    return {
      id: {
        default: "",
        parseHTML: (element) => element.getAttribute("data-id") || "",
        renderHTML: (attributes) => {
          return {
            "data-id": attributes.id,
          };
        },
      },
      isInvalid: {
        default: false,
        parseHTML: (element) => element.getAttribute("data-invalid") === "true",
        renderHTML: (attributes) => {
          return {
            "data-invalid": attributes.isInvalid ? "true" : undefined,
          };
        },
      },
      autoEdit: autoEditAttribute,
    };
  },

  addKeyboardShortcuts() {
    return { Enter: enterOpensChip(this) };
  },

  parseHTML() {
    return [
      {
        tag: "span[data-variable]",
        getAttrs: (element) => {
          const id = (element as HTMLElement).getAttribute("data-id");
          return id ? { id } : false;
        },
      },
    ];
  },

  renderHTML({ HTMLAttributes, node }) {
    return [
      "span",
      {
        "data-variable": true,
        ...HTMLAttributes,
      },
      // Never emit `{{}}` for an empty/unbound id — it breaks the backend Handlebars compile.
      node.attrs.id ? `{{${node.attrs.id}}}` : "",
    ];
  },

  renderText({ node }) {
    return node.attrs.id ? `{{${node.attrs.id}}}` : "";
  },

  addNodeView() {
    return ReactNodeViewRenderer(VariableView, {
      // The chip is edited in a contenteditable span inside this node view, so
      // every keystroke is a mutation in the node's own DOM. Left to reparse it,
      // ProseMirror reads the attributes back off markup that has no `data-raw`
      // while editing, and a chip closed with `}}` lost what was typed.
      ignoreMutation: () => true,
    });
  },

  addProseMirrorPlugins() {
    return [
      // Prevent ProseMirror from auto-selecting the variable when the user
      // clicks in empty paragraph space nearby. With selectable:true,
      // posAtCoords can resolve to the variable position even when the click
      // target is the paragraph itself, causing an unwanted NodeSelection.
      // Direct clicks on the chip's DOM are handled by the NodeView's
      // mousedown handler (which stops propagation before ProseMirror sees it).
      new Plugin({
        key: new PluginKey("variableClickGuard"),
        props: {
          handleClickOn(view, _pos, node, nodePos, event) {
            if (node.type.name !== "variable") return false;

            const dom = view.nodeDOM(nodePos);
            if (dom instanceof HTMLElement && dom.contains(event.target as globalThis.Node)) {
              return true;
            }

            let cursorPos = nodePos + node.nodeSize;
            if (dom instanceof HTMLElement) {
              const rect = dom.getBoundingClientRect();
              if (event.clientX < rect.left + rect.width / 2) {
                cursorPos = nodePos;
              }
            }

            const tr = view.state.tr.setSelection(TextSelection.create(view.state.doc, cursorPos));
            view.dispatch(tr);
            return true;
          },
        },
      }),
      // Decoration plugin to show a visual cursor when positioned before a variable after hardBreak
      new Plugin({
        key: new PluginKey("variableCursorIndicator"),
        props: {
          decorations: (state) => {
            const { selection } = state;
            const { $from, empty } = selection;

            // Only for collapsed selections
            if (!empty) return DecorationSet.empty;

            // Check if cursor is right after a hardBreak with a variable after
            const nodeBefore = $from.nodeBefore;
            const nodeAfter = $from.nodeAfter;

            if (nodeBefore?.type.name === "hardBreak" && nodeAfter?.type.name === "variable") {
              // Create a widget decoration that shows a blinking cursor
              const cursorWidget = Decoration.widget(
                $from.pos,
                () => {
                  const cursor = document.createElement("span");
                  cursor.className = "variable-cursor-indicator";
                  cursor.setAttribute("data-cursor-indicator", "true");
                  // Blinking cursor style
                  cursor.style.cssText = `
                    display: inline-block;
                    width: 1px;
                    height: 1.2em;
                    background-color: currentColor;
                    animation: var(--courier-animation-cursor-blink, cursor-blink) 1s step-end infinite;
                    vertical-align: text-bottom;
                    margin-right: -1px;
                  `;
                  return cursor;
                },
                { side: 0 }
              );

              return DecorationSet.create(state.doc, [cursorWidget]);
            }

            return DecorationSet.empty;
          },
        },
      }),
      // Fix for cursor navigation around variables after hardBreaks
      new Plugin({
        key: new PluginKey("variableCursorFix"),
        props: {
          handleKeyDown: (view, event) => {
            // Only handle arrow keys
            if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") {
              return false;
            }

            const { state } = view;
            const { selection } = state;
            const { $from } = selection;

            // Only handle collapsed selections
            if (!selection.empty) return false;

            const nodeBefore = $from.nodeBefore;
            const nodeAfter = $from.nodeAfter;

            // Case 1: ArrowLeft when cursor is right after a hardBreak, with a variable after
            // This is the problematic case where ProseMirror wants to skip over the hardBreak
            if (event.key === "ArrowLeft") {
              if (nodeBefore?.type.name === "hardBreak" && nodeAfter?.type.name === "variable") {
                // We're at the position between hardBreak and variable (the "|{{var}}" position)
                // This IS a valid cursor position - we're visually "before the variable on line 2"
                // But ProseMirror would skip over the hardBreak to before it
                // We need to manually move the cursor to before the hardBreak instead of letting
                // ProseMirror skip both the hardBreak and potentially more
                if (!nodeBefore) return false;
                const hardBreakStart = $from.pos - nodeBefore.nodeSize;
                const tr = state.tr.setSelection(TextSelection.create(state.doc, hardBreakStart));
                view.dispatch(tr);
                return true; // Prevent default - we handled it
              }

              // Case: We're right after a variable that comes right after a hardBreak
              // When pressing left, we should land between hardBreak and variable
              if (nodeBefore?.type.name === "variable") {
                if (!nodeBefore) return false;
                // Check if there's a hardBreak before this variable
                const pos = $from.pos;
                const variableStart = pos - nodeBefore.nodeSize;
                if (variableStart > $from.start()) {
                  const $beforeVariable = state.doc.resolve(variableStart);
                  if ($beforeVariable.nodeBefore?.type.name === "hardBreak") {
                    // Move cursor to right before the variable (after the hardBreak)
                    const tr = state.tr.setSelection(
                      TextSelection.create(state.doc, variableStart)
                    );
                    view.dispatch(tr);
                    return true; // Prevent default
                  }
                }
              }
            }

            // Case 2: ArrowRight when cursor is right before a hardBreak, with a variable before
            if (event.key === "ArrowRight") {
              if (nodeBefore?.type.name === "variable" && nodeAfter?.type.name === "hardBreak") {
                if (!nodeAfter) return false;
                // Check what's after the hardBreak
                const hardBreakEnd = $from.pos + nodeAfter.nodeSize;
                if (hardBreakEnd <= $from.end()) {
                  const $afterHardBreak = state.doc.resolve(hardBreakEnd);
                  if ($afterHardBreak.nodeAfter?.type.name === "variable") {
                    // Move cursor to right after the hardBreak (before the next variable)
                    const tr = state.tr.setSelection(TextSelection.create(state.doc, hardBreakEnd));
                    view.dispatch(tr);
                    return true; // Prevent default
                  }
                }
              }
            }

            return false; // Let ProseMirror handle it
          },
        },
      }),
    ];
  },
});

/**
 * Extension that inserts an empty variable chip when user types {{
 * This is used when autocomplete is disabled (disableVariablesAutocomplete=true)
 *
 * Storage:
 * - `disabled`: When true, typing {{ will not create variable chips.
 *   Set this from React via `editor.storage.variableInputRule.disabled = true`
 *   when the `variables` prop is not provided to TemplateEditor.
 */
export const VariableInputRule = Extension.create({
  name: "variableInputRule",
  // Above Typography (default 100) so the handlebars guard sees a keystroke
  // before the smart-quote and ellipsis rules can rewrite it.
  priority: 1000,

  addStorage() {
    return {
      disabled: false,
    };
  },

  addInputRules() {
    const storage = this.storage;
    return [
      new InputRule({
        // `{{`, plus any name characters that arrived with it. Autocomplete,
        // IME and pasting a word deliver several characters in one event, and
        // `{{cap` used to open the chip and leave `cap` outside it.
        find: /\{\{([a-zA-Z0-9_$.-]*)$/,
        handler: ({ range, chain, match }) => {
          if (storage.disabled) return;
          const id = match[1] ?? "";
          chain()
            .deleteRange(range)
            .insertContent([{ type: "variable", attrs: { id, isInvalid: false, autoEdit: true } }])
            .run();
        },
      }),
    ];
  },

  addProseMirrorPlugins() {
    return [handlebarsEscapePlugin()];
  },
});

/**
 * Extension that provides variable autocomplete suggestions.
 * When user types {{, shows a dropdown with available variables.
 * Pass `variables` option to configure available variables.
 * Pass `disableSuggestions: true` to disable autocomplete (falls back to VariableInputRule behavior).
 */
export const Variable = Extension.create<VariableOptions>({
  name: "variableSuggestion",

  addOptions() {
    return {
      HTMLAttributes: {},
      suggestion: {
        char: "{{",
        ...suggestion,
      },
      variables: {},
      disableSuggestions: false,
    };
  },

  addProseMirrorPlugins() {
    if (this.options.disableSuggestions) {
      return [];
    }

    return [
      Suggestion({
        editor: this.editor,
        ...this.options.suggestion,
      }),
    ];
  },
});

/**
 * @deprecated This extension has been removed. Variable conversion now happens via VariableInputRule or Variable.
 * This is a no-op extension provided for backwards compatibility and will be removed in a future major version.
 */
export const VariableTypeHandler = Extension.create({
  name: "variableTypeHandler",
});
