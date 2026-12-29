import { cn } from "@/lib";
import type { Editor } from "@tiptap/react";
import { useAtomValue, useSetAtom } from "jotai";
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Braces,
  Italic,
  Link,
  Quote,
  Strikethrough,
  Underline,
} from "lucide-react";
import type { ReactElement } from "react";
import { memo, useCallback, useMemo, useRef, useState, useEffect } from "react";
import { Toolbar } from "../Toolbar";
import { ContentTypePicker } from "./components/ContentTypePicker";
import { FontSizeButton } from "./components/FontSizeButton";
import { BackgroundColorButton } from "./components/BackgroundColorButton";
import { TextColorButton } from "./components/TextColorButton";
import { useTextmenuCommands } from "./hooks/useTextmenuCommands";
import { useTextmenuContentTypes } from "./hooks/useTextmenuContentTypes";
import { useTextmenuStates } from "./hooks/useTextmenuStates";
import { useToolbarKeyboard } from "./hooks/useToolbarKeyboard";
import { blockWithCaret } from "./blockWithCaret";
import { getNodeConfigAtom, lastActiveInputRefAtom, selectedNodeAtom } from "./store";
import { registerTextMenuElement } from "@/components/utils/editorFocus";
import type { TextMenuConfig } from "./config";
import { TEXT_MENU_SHORTCUTS } from "./shortcuts";

// We memorize the button so each button is not rerendered
// on every editor state change
const MemoButton = memo(Toolbar.Button);
const MemoContentTypePicker = memo(ContentTypePicker);

export interface TextMenuProps {
  editor: Editor;
  config?: TextMenuConfig;
  /**
   * Whether this is the toolbar for the blocks on the canvas. Alt+F10 can then
   * show it by selecting the block with the caret. A field in the sidebar has
   * no block to select, and selecting one would replace the form it is in.
   */
  selectsBlocks?: boolean;
}

export const TextMenu = ({ editor, config, selectsBlocks = false }: TextMenuProps) => {
  const states = useTextmenuStates(editor);
  const blockOptions = useTextmenuContentTypes(editor);
  const toolbarRef = useRef<HTMLDivElement>(null);
  const lastActiveInput = useAtomValue(lastActiveInputRefAtom);
  const selectedNode = useAtomValue(selectedNodeAtom);
  const currentNodeName = selectedNode?.type.name;
  const getNodeConfig = useAtomValue(getNodeConfigAtom);

  // Track selection changes with a state that triggers re-renders
  const [selectionState, setSelectionState] = useState(() => {
    const { selection } = editor.state;
    return {
      from: selection.from,
      to: selection.to,
      empty: selection.empty,
    };
  });

  // Listen to editor selection changes
  useEffect(() => {
    const updateSelection = () => {
      const { selection } = editor.state;
      setSelectionState({
        from: selection.from,
        to: selection.to,
        empty: selection.empty,
      });
    };

    // Listen to selection updates
    editor.on("selectionUpdate", updateSelection);
    editor.on("transaction", updateSelection);

    return () => {
      editor.off("selectionUpdate", updateSelection);
      editor.off("transaction", updateSelection);
    };
  }, [editor]);

  // Check if there's an active text selection
  const hasTextSelection = useMemo(() => {
    return !selectionState.empty && selectionState.from !== selectionState.to;
  }, [selectionState]);

  const menuConfig = useMemo(
    () => config || getNodeConfig(currentNodeName || "", hasTextSelection),
    [config, getNodeConfig, currentNodeName, hasTextSelection]
  );

  const commands = useTextmenuCommands(editor, menuConfig, states);

  // The toolbar shows for the selected block, so select the one with the caret.
  const setSelectedNode = useSetAtom(selectedNodeAtom);
  const showToolbar = useCallback(() => {
    if (editor.isDestroyed || !editor.isEditable) return false;
    // A block such as an image is selected with the editor blurred. The caret is
    // left over from somewhere else then.
    if (selectedNode && !editor.isFocused) return false;
    const block = blockWithCaret(editor.state.selection);
    if (!block) return false;
    editor.view.focus();
    setSelectedNode(block);
    editor.commands.updateSelectionState?.(block);
    return true;
  }, [editor, selectedNode, setSelectedNode]);
  const toolbarKeyboard = useToolbarKeyboard(
    editor,
    toolbarRef,
    selectsBlocks ? showToolbar : undefined
  );

  const handleColorChange = useCallback(
    (color: string) => {
      if (color === "transparent" || !color) {
        commands.onUnsetColor();
      } else {
        commands.onSetColor(color);
      }
    },
    [commands]
  );

  // Background color's picker gets its own registration slot. `registerPopover` holds
  // one element, so sharing it with Text color let a closing picker's late
  // unmount (exit animation) unregister the other picker that had just opened.
  const backgroundColorPopoverCleanup = useRef<(() => void) | null>(null);
  const registerBackgroundColorPopover = useCallback(
    (element: HTMLElement | null) => {
      backgroundColorPopoverCleanup.current?.();
      backgroundColorPopoverCleanup.current = element
        ? registerTextMenuElement(editor, element)
        : null;
    },
    [editor]
  );

  const handleBackgroundColorChange = useCallback(
    (color: string | null) => {
      if (color === null) {
        commands.onUnsetBackgroundColor();
      } else {
        commands.onSetBackgroundColor(color);
      }
    },
    [commands]
  );

  const handleLinkToggle = () => {
    const { selection } = editor.state;

    // Only prevent link creation if we're in a non-text context
    // Allow link creation if we have selection OR if we're positioned in text
    if (selection.empty && !states.isLink && !editor.can().setLink({ href: "" })) {
      return;
    }

    if (states.isLink) {
      // If link is already active, show the form to edit it
      const tr = editor.state.tr.setMeta("showLinkForm", {
        from: selection.from,
        to: selection.to,
      });
      editor.view.dispatch(tr);
    } else {
      // Create new link
      const tr = editor.state.tr.setMeta("showLinkForm", {
        from: selection.from,
        to: selection.to,
      });
      editor.view.dispatch(tr);
    }
  };

  const handleVariableClick = () => {
    // Case 1: TextInput is focused
    if (lastActiveInput.ref) {
      const element = lastActiveInput.ref;
      const value = element.value;
      const caretPos = lastActiveInput.caretPosition || element.selectionStart || 0;

      // Insert {{ at last known caret position
      const beforeCursor = value.substring(0, caretPos);
      const afterCursor = value.substring(caretPos);
      const newValue = `${beforeCursor}{{${afterCursor}`;
      const newCaretPosition = caretPos + 2; // Move caret after {{

      // Focus first
      element.focus();

      // Create and dispatch a proper change event
      const changeEvent = new Event("input", { bubbles: true, cancelable: true });
      Object.defineProperty(changeEvent, "target", {
        writable: false,
        value: { ...element, value: newValue },
      });

      // Update value and trigger change
      element.value = newValue;
      element.dispatchEvent(changeEvent);

      // Set caret position after change event
      element.setSelectionRange(newCaretPosition, newCaretPosition);

      // Calculate cursor position for suggestions popup
      const containerRect = element.getBoundingClientRect();
      if (containerRect) {
        const textBeforeCursor = newValue.slice(0, newCaretPosition);
        const tempSpan = document.createElement("span");
        tempSpan.style.font = window.getComputedStyle(element).font;
        tempSpan.style.whiteSpace = "pre-wrap";
        tempSpan.textContent = textBeforeCursor;
        document.body.appendChild(tempSpan);

        const textWidth = tempSpan.offsetWidth;
        document.body.removeChild(tempSpan);

        const lineHeight = parseInt(window.getComputedStyle(element).lineHeight);
        const lines = textBeforeCursor.split("\n").length - 1;

        // Dispatch a custom event to show suggestions
        const showSuggestionsEvent = new CustomEvent("showVariableSuggestions", {
          detail: {
            cursorPosition: {
              left: Math.min(textWidth % element.offsetWidth, element.offsetWidth - 200),
              top: lines * lineHeight + 30,
            },
          },
          bubbles: true,
        });
        element.dispatchEvent(showSuggestionsEvent);
      }
      return;
    }

    // Case 2: Editor's Paragraph/Heading is focused
    // Insert an empty variable chip directly
    editor
      .chain()
      .focus()
      // `autoEdit` is what opens it: inserting one from a menu is a deliberate
      // action, so the chip opens ready to be named.
      .insertContent([{ type: "variable", attrs: { id: "", isInvalid: false, autoEdit: true } }])
      .run();
  };

  const renderButton = (
    key: keyof typeof menuConfig,
    icon: JSX.Element,
    tooltip: string,
    onClick: () => void,
    active: boolean,
    shortcut?: string[],
    dataAttributes?: Record<string, unknown>,
    isToggle = true
  ) => {
    const config = menuConfig[key];
    if (!config || Array.isArray(config)) return null;
    if (config.state === "hidden") return null;

    return (
      <MemoButton
        key={key}
        tooltip={config.state === "disabled" && config.reason ? config.reason : tooltip}
        tooltipShortcut={config.state === "disabled" ? undefined : shortcut}
        onClick={onClick}
        active={active}
        aria-label={tooltip}
        aria-pressed={isToggle ? active : undefined}
        data-active={active || undefined}
        disabled={config.state === "disabled"}
        {...dataAttributes}
      >
        {icon}
      </MemoButton>
    );
  };

  const renderGroup = (
    items: (ReactElement | null | false)[],
    groupKey: string,
    segmented = false
  ) => {
    const visibleItems = items.filter((item): item is ReactElement => Boolean(item));
    return visibleItems.length > 0 ? (
      <div
        key={groupKey}
        className={cn(
          "courier-flex courier-items-center courier-gap-1",
          segmented
            ? "courier-gap-0.5 courier-p-0.5 courier-rounded-lg courier-bg-secondary [&_button]:courier-h-7 [&_button]:courier-min-w-7 [&_button]:courier-w-7 [&_button]:courier-rounded-md [&_button]:courier-text-muted-foreground [&_button:not([data-active]):not([aria-disabled]):hover]:courier-text-foreground [&_button[data-active]]:!courier-bg-background [&_button[data-active]]:!courier-text-foreground [&_button[data-active]]:courier-shadow-sm [&_button[data-active]_svg]:!courier-text-foreground"
            : // Subtle pills: muted label, darker on hover (the group rule outranks the button's own hover).
              "[&_button]:courier-rounded-lg [&_button:not([data-active])]:courier-bg-secondary [&_button:not([data-active])]:courier-text-neutral-600 dark:[&_button:not([data-active])]:courier-text-neutral-300 [&_button:not([data-active]):not([aria-disabled]):hover]:courier-bg-muted [&_button:not([data-active]):not([aria-disabled]):hover]:courier-text-foreground"
        )}
      >
        {visibleItems}
      </div>
    ) : null;
  };

  const contentTypeGroup = renderGroup(
    [
      menuConfig.contentType?.state !== "hidden" &&
        menuConfig.contentType?.state !== undefined &&
        blockOptions.length > 0 && (
          <MemoContentTypePicker
            key="content-type"
            // Disabled keeps the picker (to turn a heading back into text) but not the headings.
            options={
              menuConfig.contentType.state === "disabled"
                ? blockOptions.map((option) =>
                    option.type === "option" && option.id.startsWith("heading")
                      ? { ...option, blocked: true }
                      : option
                  )
                : blockOptions
            }
            containerRef={toolbarRef}
          />
        ),
    ],
    "content-type-group"
  );

  // Bold is hidden for headings (h1/h2/h3) because the email renderer applies
  // font-weight to the entire heading container, making inline bold indistinguishable
  const boldConfig = menuConfig.bold;
  const effectiveBoldState =
    states.isHeading && boldConfig?.state === "enabled" ? { state: "hidden" as const } : boldConfig;

  const textStyleGroup = renderGroup(
    [
      effectiveBoldState?.state !== "hidden" &&
        renderButton(
          "bold",
          <Bold strokeWidth={1.25} className="courier-w-4 courier-h-4" />,
          "Bold",
          commands.onBold,
          states.isBold,
          TEXT_MENU_SHORTCUTS.bold
        ),
      renderButton(
        "italic",
        <Italic strokeWidth={1.25} className="courier-w-4 courier-h-4" />,
        "Italic",
        commands.onItalic,
        states.isItalic,
        TEXT_MENU_SHORTCUTS.italic
      ),
      renderButton(
        "underline",
        <Underline strokeWidth={1.25} className="courier-w-4 courier-h-4" />,
        "Underline",
        commands.onUnderline,
        states.isUnderline,
        TEXT_MENU_SHORTCUTS.underline
      ),
      renderButton(
        "strike",
        <Strikethrough strokeWidth={1.25} className="courier-w-4 courier-h-4" />,
        "Strikethrough",
        commands.onStrike,
        states.isStrike,
        TEXT_MENU_SHORTCUTS.strike
      ),
      menuConfig.textColor?.state === "enabled" && (
        <TextColorButton
          key="text-color"
          color={states.currentColor}
          onChange={handleColorChange}
          popoverRef={toolbarKeyboard.registerPopover}
        />
      ),
      menuConfig.backgroundColor?.state === "enabled" && (
        <BackgroundColorButton
          key="background-color"
          backgroundColor={states.currentBackgroundColor}
          onChange={handleBackgroundColorChange}
          popoverRef={registerBackgroundColorPopover}
        />
      ),
      menuConfig.fontSize?.state === "enabled" && (
        <FontSizeButton
          key="font-size"
          fontSize={states.currentFontSize}
          inheritedFontSize={states.inheritedFontSize}
          onChange={commands.onSetFontSize}
          containerRef={toolbarRef}
        />
      ),
    ],
    "text-style-group"
  );

  const alignmentGroup = renderGroup(
    [
      renderButton(
        "alignLeft",
        <AlignLeft strokeWidth={1.25} className="courier-w-4 courier-h-4" />,
        "Align left",
        commands.onAlignLeft,
        states.isAlignLeft
      ),
      renderButton(
        "alignCenter",
        <AlignCenter strokeWidth={1.25} className="courier-w-4 courier-h-4" />,
        "Align center",
        commands.onAlignCenter,
        states.isAlignCenter
      ),
      renderButton(
        "alignRight",
        <AlignRight strokeWidth={1.25} className="courier-w-4 courier-h-4" />,
        "Align right",
        commands.onAlignRight,
        states.isAlignRight
      ),
      renderButton(
        "alignJustify",
        <AlignJustify strokeWidth={1.25} className="courier-w-4 courier-h-4" />,
        "Justify",
        commands.onAlignJustify,
        states.isAlignJustify
      ),
    ],
    "alignment-group",
    true
  );

  // Don't show quote button when inside a list
  const blockStyleGroup =
    states.isOrderedList || states.isUnorderedList
      ? null
      : renderGroup(
          [
            renderButton(
              "quote",
              <Quote strokeWidth={1.25} className="courier-w-4 courier-h-4 courier-rotate-180" />,
              "Quote",
              commands.onQuote,
              states.isQuote
            ),
          ],
          "block-style-group"
        );

  const insertGroup = renderGroup(
    [
      renderButton(
        "link",
        <Link strokeWidth={1.25} className="courier-w-4 courier-h-4" />,
        "Link",
        handleLinkToggle,
        states.isLink,
        undefined,
        undefined,
        false
      ),
      renderButton(
        "variable",
        <Braces strokeWidth={1.25} className="courier-w-4 courier-h-4" />,
        "Variable",
        handleVariableClick,
        false,
        TEXT_MENU_SHORTCUTS.variable,
        { "data-variable-button": "true" },
        false
      ),
    ],
    "insert-group"
  );

  return (
    <Toolbar.Wrapper
      ref={toolbarRef}
      className="!courier-shadow-md courier-justify-center courier-rounded-xl !courier-p-1 courier-gap-1"
      role="toolbar"
      aria-label="Text formatting"
      aria-orientation="horizontal"
      data-text-menu=""
      onKeyDown={toolbarKeyboard.onKeyDown}
      onFocus={toolbarKeyboard.onFocus}
      onPointerDownCapture={toolbarKeyboard.onPointerDownCapture}
    >
      {[contentTypeGroup, textStyleGroup, alignmentGroup, blockStyleGroup, insertGroup].filter(
        Boolean
      )}
    </Toolbar.Wrapper>
  );
};
