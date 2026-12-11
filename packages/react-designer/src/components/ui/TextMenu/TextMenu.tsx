import type { Editor } from "@tiptap/react";
import { useAtomValue } from "jotai";
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Italic,
  Link,
  Quote,
  Strikethrough,
  Underline,
} from "lucide-react";
import type { ReactElement } from "react";
import { Fragment, memo, useCallback, useMemo, useRef, useState, useEffect } from "react";
import { Toolbar } from "../Toolbar";
import { ContentTypePicker } from "./components/ContentTypePicker";
import { FontSizeButton } from "./components/FontSizeButton";
import { BackgroundColorButton } from "./components/BackgroundColorButton";
import { TextColorButton } from "./components/TextColorButton";
import { useTextmenuCommands } from "./hooks/useTextmenuCommands";
import { useTextmenuContentTypes } from "./hooks/useTextmenuContentTypes";
import { useTextmenuStates } from "./hooks/useTextmenuStates";
import { useToolbarKeyboard } from "./hooks/useToolbarKeyboard";
import { getNodeConfigAtom, lastActiveInputRefAtom, selectedNodeAtom } from "./store";
import { registerTextMenuElement } from "@/components/utils/editorFocus";
import type { TextMenuConfig } from "./config";
import { VariableIcon } from "../../ui-kit/Icon/VariableIcon";
import { BinIcon, DuplicateIcon, RemoveFormattingIcon } from "../../ui-kit/Icon";
import {
  BLOCK_ACTION_LABELS,
  type BlockActionKey,
  runBlockAction,
} from "../SortableItemWrapper/blockActions";
import { useShownBlockActions } from "./hooks/useShownBlockActions";

// We memorize the button so each button is not rerendered
// on every editor state change
const MemoButton = memo(Toolbar.Button);
const MemoContentTypePicker = memo(ContentTypePicker);

export interface TextMenuProps {
  editor: Editor;
  config?: TextMenuConfig;
}

export const TextMenu = ({ editor, config }: TextMenuProps) => {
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
  const selectedBlockId = selectedNode?.attrs?.id as string | undefined;
  const shownBlockActions = useShownBlockActions(editor, selectedBlockId);
  const toolbarKeyboard = useToolbarKeyboard(editor, toolbarRef);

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
        disabled={config.state === "disabled"}
        {...dataAttributes}
      >
        {icon}
      </MemoButton>
    );
  };

  const renderGroup = (items: (ReactElement | null | false)[], groupKey: string) => {
    const visibleItems = items.filter((item): item is ReactElement => Boolean(item));
    return visibleItems.length > 0 ? (
      <div key={groupKey} className="courier-flex courier-items-center courier-gap-0.5">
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
          ["Mod", "B"]
        ),
      renderButton(
        "italic",
        <Italic strokeWidth={1.25} className="courier-w-4 courier-h-4" />,
        "Italic",
        commands.onItalic,
        states.isItalic,
        ["Mod", "I"]
      ),
      renderButton(
        "underline",
        <Underline strokeWidth={1.25} className="courier-w-4 courier-h-4" />,
        "Underline",
        commands.onUnderline,
        states.isUnderline,
        ["Mod", "U"]
      ),
      renderButton(
        "strike",
        <Strikethrough strokeWidth={1.25} className="courier-w-4 courier-h-4" />,
        "Strikethrough",
        commands.onStrike,
        states.isStrike,
        ["Mod", "Shift", "S"]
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
        states.isAlignLeft,
        ["Shift", "Mod", "L"]
      ),
      renderButton(
        "alignCenter",
        <AlignCenter strokeWidth={1.25} className="courier-w-4 courier-h-4" />,
        "Align center",
        commands.onAlignCenter,
        states.isAlignCenter,
        ["Shift", "Mod", "E"]
      ),
      renderButton(
        "alignRight",
        <AlignRight strokeWidth={1.25} className="courier-w-4 courier-h-4" />,
        "Align right",
        commands.onAlignRight,
        states.isAlignRight,
        ["Shift", "Mod", "R"]
      ),
      renderButton(
        "alignJustify",
        <AlignJustify strokeWidth={1.25} className="courier-w-4 courier-h-4" />,
        "Justify",
        commands.onAlignJustify,
        states.isAlignJustify,
        ["Shift", "Mod", "J"]
      ),
    ],
    "alignment-group"
  );

  // Don't show quote button when inside a list
  const blockStyleGroup =
    states.isOrderedList || states.isUnorderedList
      ? null
      : renderGroup(
          [
            renderButton(
              "quote",
              <Quote strokeWidth={1.25} className="courier-w-4 courier-h-4" />,
              "Quote",
              commands.onQuote,
              states.isQuote,
              ["Mod", "Shift", "B"]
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
        ["Mod", "K"],
        undefined,
        false
      ),
      renderButton(
        "variable",
        <VariableIcon width={16} />,
        "Variable",
        handleVariableClick,
        false,
        ["Mod", "V"],
        { "data-variable-button": "true" },
        false
      ),
    ],
    "insert-group"
  );

  // The selected block's actions (remove formatting, duplicate, delete), so a
  // keyboard user reaches them from the text: Alt+F10, then End. Each runs the
  // block panel's own action, and appears only where the panel shows it.
  const blockActionIcons: Record<BlockActionKey, JSX.Element> = {
    removeFormatting: <RemoveFormattingIcon color="currentColor" />,
    duplicate: <DuplicateIcon color="currentColor" />,
    delete: <BinIcon color="currentColor" />,
  };
  const blockActionsGroup =
    shownBlockActions.length > 0 ? (
      <div
        key="block-actions-group"
        role="group"
        aria-label="Block actions"
        className="courier-flex courier-items-center courier-gap-0.5"
      >
        {shownBlockActions.map((action) => (
          <MemoButton
            key={action}
            tooltip={BLOCK_ACTION_LABELS[action]}
            aria-label={BLOCK_ACTION_LABELS[action]}
            data-block-action={action}
            className={
              action === "delete" ? "courier-text-[#DC2626] dark:courier-text-red-500" : undefined
            }
            onClick={(event) =>
              // A click from Enter or Space has no pointer behind it (detail 0).
              runBlockAction(editor, selectedBlockId, action, { keyboard: event.detail === 0 })
            }
          >
            {blockActionIcons[action]}
          </MemoButton>
        ))}
      </div>
    ) : null;

  const groups = [
    contentTypeGroup,
    textStyleGroup,
    alignmentGroup,
    blockStyleGroup,
    insertGroup,
    blockActionsGroup,
  ].filter(Boolean);

  return (
    <Toolbar.Wrapper
      ref={toolbarRef}
      className="courier-border-b rounded-b-none rounded-t-sm !courier-shadow-md courier-justify-center courier-rounded-lg"
      role="toolbar"
      aria-label="Text formatting"
      aria-orientation="horizontal"
      data-text-menu=""
      onKeyDown={toolbarKeyboard.onKeyDown}
      onFocus={toolbarKeyboard.onFocus}
      onPointerDownCapture={toolbarKeyboard.onPointerDownCapture}
    >
      {groups.map((item, index) => (
        <Fragment key={`item-${index}`}>
          {item}
          {index < groups.length - 1 && <Toolbar.Divider />}
        </Fragment>
      ))}
    </Toolbar.Wrapper>
  );
};
