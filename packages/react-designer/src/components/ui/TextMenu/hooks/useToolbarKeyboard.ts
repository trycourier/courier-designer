import type { Editor } from "@tiptap/react";
import type { FocusEvent, KeyboardEvent, RefObject } from "react";
import { useCallback, useEffect, useLayoutEffect, useRef } from "react";
import { registerTextMenuElement, setTextMenuKeyboardMode } from "@/components/utils/editorFocus";

/** Popover content the toolbar's own controls open. It portals into the toolbar
 * or the theme container, and handles its own keys. */
const POPOVER_SELECTOR = "[data-radix-popper-content-wrapper]";
const ITEM_SELECTOR = "button, input, select, textarea";

/** The toolbar's own controls, in order: not the ones inside its popovers. */
export const getToolbarItems = (toolbar: HTMLElement | null): HTMLElement[] => {
  if (!toolbar) return [];
  return Array.from(toolbar.querySelectorAll<HTMLElement>(ITEM_SELECTOR)).filter(
    (item) =>
      !item.closest(POPOVER_SELECTOR) &&
      !(item as HTMLButtonElement).disabled &&
      item.getAttribute("aria-hidden") !== "true"
  );
};

const isTextField = (element: HTMLElement) =>
  element instanceof HTMLTextAreaElement ||
  (element instanceof HTMLInputElement &&
    !["button", "checkbox", "radio", "submit", "reset"].includes(element.type));

/** Whether the toolbar is on the page and showing (the bubble menu unmounts or hides it). */
const isShowing = (toolbar: HTMLElement | null) =>
  !!toolbar && toolbar.isConnected && toolbar.getClientRects().length > 0;

/**
 * Keyboard access for a text formatting toolbar, following the WAI-ARIA
 * toolbar pattern:
 *
 * - Alt+F10 in the editor moves focus to the toolbar.
 * - One control is in the tab order at a time (roving tabindex). Arrow keys
 *   move between controls and wrap, Home and End jump to the ends.
 * - Escape returns focus to the editor, with its selection.
 *
 * It registers the toolbar (and, through `registerPopover`, a popover it
 * portals elsewhere) as the editor's text menu, so content syncs treat the
 * editor as busy while focus is there. And it records whether the menu is
 * being driven from the keyboard: only then do commands leave focus in the
 * menu. A pointer press switches back, so a click still focuses the editor as
 * it always did.
 */
export const useToolbarKeyboard = (editor: Editor, toolbarRef: RefObject<HTMLElement>) => {
  const activeIndex = useRef(0);

  // After every render: controls come and go with the selection.
  useLayoutEffect(() => {
    const items = getToolbarItems(toolbarRef.current);
    if (items.length === 0) return;
    if (activeIndex.current >= items.length) activeIndex.current = 0;
    items.forEach((item, index) => {
      item.tabIndex = index === activeIndex.current ? 0 : -1;
    });
  });

  const focusItem = useCallback(
    (index: number) => {
      const items = getToolbarItems(toolbarRef.current);
      if (items.length === 0) return;
      const next = (index + items.length) % items.length;
      items.forEach((item, i) => {
        item.tabIndex = i === next ? 0 : -1;
      });
      activeIndex.current = next;
      items[next].focus();
    },
    [toolbarRef]
  );

  useEffect(() => {
    const toolbar = toolbarRef.current;
    if (!toolbar) return;
    return registerTextMenuElement(editor, toolbar);
  });

  // A popover portalled outside the toolbar registers through this callback ref.
  const popoverCleanup = useRef<(() => void) | null>(null);
  const registerPopover = useCallback(
    (element: HTMLElement | null) => {
      popoverCleanup.current?.();
      popoverCleanup.current = element ? registerTextMenuElement(editor, element) : null;
    },
    [editor]
  );

  // Alt+F10 from the editor, the shortcut editors use to reach their toolbar.
  useEffect(() => {
    const dom = editor.view?.dom as HTMLElement | undefined;
    if (!dom) return;
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (!event.altKey || event.key !== "F10") return;
      if (!isShowing(toolbarRef.current)) return;
      event.preventDefault();
      setTextMenuKeyboardMode(editor, true);
      focusItem(activeIndex.current);
    };
    dom.addEventListener("keydown", onKeyDown);
    return () => dom.removeEventListener("keydown", onKeyDown);
  }, [editor, focusItem, toolbarRef]);

  const onKeyDown = useCallback(
    (event: KeyboardEvent<HTMLElement>) => {
      const target = event.target as HTMLElement;
      const toolbar = toolbarRef.current;
      // Keys from a popover (or anything else portalled under this component)
      // belong to it.
      if (!toolbar || !toolbar.contains(target) || target.closest(POPOVER_SELECTOR)) return;
      const items = getToolbarItems(toolbar);
      const index = items.indexOf(target);
      if (index === -1) return;

      // Pressing a key on a control (not typing in a field) means the menu is
      // being used from the keyboard.
      if (!isTextField(target) || event.key === "Escape" || event.key === "Tab") {
        setTextMenuKeyboardMode(editor, true);
      }

      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        editor.commands.focus();
        return;
      }

      // A text field keeps its arrow, Home and End keys for the caret.
      if (isTextField(target)) return;

      const moves: Record<string, number> = {
        ArrowRight: index + 1,
        ArrowLeft: index - 1,
        Home: 0,
        End: items.length - 1,
      };
      if (!(event.key in moves)) return;
      event.preventDefault();
      event.stopPropagation();
      focusItem(moves[event.key]);
    },
    [editor, focusItem, toolbarRef]
  );

  const onFocus = useCallback(
    (event: FocusEvent<HTMLElement>) => {
      const index = getToolbarItems(toolbarRef.current).indexOf(event.target as HTMLElement);
      if (index !== -1) activeIndex.current = index;
    },
    [toolbarRef]
  );

  // Any pointer press in the menu (React events reach here from its portalled
  // popovers too) hands control back to the pointer.
  const onPointerDownCapture = useCallback(() => setTextMenuKeyboardMode(editor, false), [editor]);

  return { onKeyDown, onFocus, onPointerDownCapture, registerPopover };
};
