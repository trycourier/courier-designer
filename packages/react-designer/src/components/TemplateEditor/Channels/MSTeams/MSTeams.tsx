import { useContentUpdateFilter } from "../../hooks/useContentUpdateFilter";
import { shouldCanvasIgnoreKey } from "@/components/utils/designerKeyTarget";
import { MSTeamsCardTextOnly } from "./msteamsCardTextOnly";
import { MSTeamsButtonLabelLock } from "./msteamsButtonLabelLock";
import { editorHoldsFocus } from "@/components/utils/editorFocus";
import type { MessageRouting } from "@/components/Providers/store";
import { isTemplateLoadingAtom } from "@/components/Providers/store";
import {
  templateEditorAtom,
  isTemplateTransitioningAtom,
  templateEditorContentAtom,
  isDraggingAtom,
  pendingAutoSaveAtom,
  visibleBlocksAtom,
  isPresetReference,
  getFormUpdating,
  previewLocaleAtom,
  type VisibleBlockItem,
  type BlockElementType,
} from "@/components/TemplateEditor/store";
import { ExtensionKit } from "@/components/extensions/extension-kit";
import { useCanvasTabNavigation } from "../../hooks/useCanvasTabNavigation";
import { clearCanvasSelection } from "../../hooks/canvasSelection";
import { DropRules, setTrailingTypes } from "@/components/extensions/DropRules";
import { useMSTeamsFormat, type MSTeamsFormat } from "./msteamsFormat";
import { MessagingChannelPaste } from "@/components/extensions/MessagingChannelPaste";
import type { TextMenuConfig } from "@/components/ui/TextMenu/config";
import { selectedNodeAtom } from "@/components/ui/TextMenu/store";
import type { TiptapDoc } from "@/lib/utils";
import {
  applyLocaleToContent,
  convertElementalToTiptap,
  convertTiptapToElemental,
  updateElemental,
} from "@/lib/utils";
import { setTestEditor } from "@/lib/testHelpers";
import type { ChannelType } from "@/store";
import type { ElementalNode } from "@/types/elemental.types";
import type { Node } from "@tiptap/pm/model";
import type { AnyExtension, Editor } from "@tiptap/react";
import { Extension } from "@tiptap/core";
import { TextSelection, type Transaction } from "@tiptap/pm/state";
import { useCurrentEditor } from "@tiptap/react";
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import React, {
  forwardRef,
  type HTMLAttributes,
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { MainLayout } from "../../../ui/MainLayout";
import type { TemplateEditorProps } from "../../TemplateEditor";
import { usePragmaticDnd } from "../../hooks/usePragmaticDnd";
import { Channels } from "../Channels";
import { useHandlebarsPreviewData } from "@/hooks/useHandlebarsPreviewData";

type UniqueIdentifier = string | number;

export const defaultMSTeamsContent: ElementalNode[] = [{ type: "text", content: "\n" }];

// Helper function to get or create default MSTeams element
const getOrCreateMSTeamsElement = (
  templateEditorContent: { elements: ElementalNode[] } | null | undefined
): ElementalNode => {
  let element: ElementalNode | undefined = templateEditorContent?.elements.find(
    (el: ElementalNode): el is ElementalNode & { type: "channel"; channel: "msteams" } =>
      el.type === "channel" && el.channel === "msteams"
  );

  if (!element) {
    element = {
      type: "channel",
      channel: "msteams",
      elements: defaultMSTeamsContent,
    };
  }

  return element!;
};

export const MSTeamsEditorContent = ({ value }: { value?: TiptapDoc }) => {
  const { editor } = useCurrentEditor();
  const setTemplateEditor = useSetAtom(templateEditorAtom);
  const templateEditorContent = useAtomValue(templateEditorContentAtom);
  const isTemplateLoading = useAtomValue(isTemplateLoadingAtom);
  const selectedNode = useAtomValue(selectedNodeAtom);
  const isValueUpdated = useRef(false);
  const mountedRef = useRef(false);

  useEffect(() => {
    if (isTemplateLoading) {
      isValueUpdated.current = false;
    }
  }, [isTemplateLoading]);

  useEffect(() => {
    if (!editor || isTemplateLoading !== false || isValueUpdated.current || !value) {
      return;
    }

    isValueUpdated.current = true;

    editor.commands.setContent(value);
  }, [editor, value, isTemplateLoading]);

  useEffect(() => {
    if (editor) {
      setTemplateEditor(editor);
      setTestEditor("teams", editor);
      setTimeout(() => {
        editor.commands.blur();
      }, 1);
    }
  }, [editor, setTemplateEditor]);

  useEffect(() => {
    if (editor && mountedRef.current) {
      editor.commands.updateSelectionState(selectedNode);
    }
  }, [editor, selectedNode]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Update editor content when templateEditorContent changes
  useEffect(() => {
    if (!editor || !templateEditorContent) return;

    // Don't update content if user is actively typing
    if (editorHoldsFocus(editor)) return;

    // Don't update content if a sidebar form is actively updating the editor
    if (getFormUpdating()) return;

    // Don't update content if user is focused on a sidebar form input
    const activeElement = document.activeElement;
    if (activeElement?.closest("[data-sidebar-form]")) return;

    const element = getOrCreateMSTeamsElement(templateEditorContent);

    const newContent = convertElementalToTiptap(
      {
        version: "2022-01-01",
        elements: [element],
      },
      { channel: "msteams" }
    );

    const incomingContent = convertTiptapToElemental(newContent);
    const currentContent = convertTiptapToElemental(editor.getJSON() as TiptapDoc);

    // Only update if content has actually changed to avoid infinite loops
    if (JSON.stringify(incomingContent) !== JSON.stringify(currentContent)) {
      setTimeout(() => {
        const activeEl = document.activeElement;
        const sidebarFocused = activeEl?.closest("[data-sidebar-form]") !== null;
        if (!editorHoldsFocus(editor) && !getFormUpdating() && !sidebarFocused) {
          editor.commands.setContent(newContent);
        }
      }, 1);
    }
  }, [editor, templateEditorContent]);

  return null;
};

export interface MSTeamsRenderProps {
  content: TiptapDoc;
  extensions: AnyExtension[];
  editable: boolean;
  autofocus: boolean;
  onUpdate: ({ editor }: { editor: Editor }) => void;
  items: { Sidebar: VisibleBlockItem[]; Editor: UniqueIdentifier[] };
  selectedNode: Node | null;
  /** Clears the selection, as Email's render props do, e.g. on a click outside the canvas. */
  setSelectedNode?: (node: Node | null) => void;
  msteamsEditor: Editor | null;
  textMenuConfig: TextMenuConfig;
  /** Drops the canvas selection and blurs the editor, for a click outside the blocks. */
  clearSelection?: () => void;
}

export interface MSTeamsProps
  extends Pick<
      TemplateEditorProps,
      | "hidePublish"
      | "theme"
      | "variables"
      | "variableViewMode"
      | "disableVariablesAutocomplete"
      | "channels"
      | "routing"
      | "value"
      | "colorScheme"
    >,
    Omit<HTMLAttributes<HTMLDivElement>, "value" | "onChange"> {
  readOnly?: boolean;
  /**
   * When false, the editor does not take focus when it mounts. Ignored when read-only.
   * @default true
   */
  autofocus?: boolean;
  headerRenderer?: ({
    hidePublish,
    channels,
    routing,
  }: {
    hidePublish?: boolean;
    channels?: ChannelType[];
    routing?: MessageRouting;
  }) => React.ReactNode;
  render?: (props: MSTeamsRenderProps) => React.ReactNode;
}

// MS Teams doesn't support alignment controls
const hiddenAlignmentConfigs = {
  alignLeft: { state: "hidden" } as const,
  alignCenter: { state: "hidden" } as const,
  alignRight: { state: "hidden" } as const,
  alignJustify: { state: "hidden" } as const,
};

// MS Teams doesn't support underline and strike
const hiddenFormattingConfigs = {
  underline: { state: "hidden" } as const,
  strike: { state: "hidden" } as const,
};

// Conditional rules for MS Teams
const msteamsConditionalRules = [
  {
    id: "msteams-blockquote-bold-italic-mutex-1",
    trigger: { type: "node" as const, name: "blockquote", active: true },
    conditions: { activeItems: ["italic"] as Array<keyof TextMenuConfig> },
    action: { type: "toggle_off" as const, targets: ["italic"] as Array<keyof TextMenuConfig> },
  },
  {
    id: "msteams-blockquote-bold-italic-mutex-2",
    trigger: { type: "node" as const, name: "blockquote", active: true },
    conditions: { activeItems: ["bold"] as Array<keyof TextMenuConfig> },
    action: { type: "toggle_off" as const, targets: ["bold"] as Array<keyof TextMenuConfig> },
  },
];

// Common MS Teams configs to spread into all menu configurations
const msteamsCommonConfigs = {
  conditionalRules: msteamsConditionalRules,
  ...hiddenFormattingConfigs,
  ...hiddenAlignmentConfigs,
};

// Default config when no node is selected
const msteamsDefaultConfig: TextMenuConfig = {
  contentType: { state: "hidden" },
  bold: { state: "hidden" },
  italic: { state: "hidden" },
  quote: { state: "hidden" },
  orderedList: { state: "hidden" },
  unorderedList: { state: "hidden" },
  link: { state: "hidden" },
  variable: { state: "hidden" },
  ...msteamsCommonConfigs,
};

/**
 * Get text menu configuration for an MS Teams node based on selection state
 * This function applies MS Teams-specific constraints while respecting text selection
 */
const CARD_UNSUPPORTED_REASON =
  "An Adaptive card can't show this. Switch to the Text message format in the Teams channel settings.";

/** In an Adaptive card, quotes and headings would reach Teams as raw "> " and "#". */
const withMSTeamsFormat = (config: TextMenuConfig, format: MSTeamsFormat): TextMenuConfig => {
  if (format !== "adaptive_card") return config;
  const disable = (item: TextMenuConfig["quote"]) =>
    item && item.state !== "hidden"
      ? { state: "disabled" as const, reason: CARD_UNSUPPORTED_REASON }
      : item;
  return { ...config, quote: disable(config.quote), contentType: disable(config.contentType) };
};

export const getTextMenuConfigForMSTeamsNode = (
  nodeName: string,
  hasTextSelection: boolean = false,
  format: MSTeamsFormat = "text"
): TextMenuConfig => withMSTeamsFormat(getBaseTextMenuConfig(nodeName, hasTextSelection), format);

const getBaseTextMenuConfig = (nodeName: string, hasTextSelection: boolean): TextMenuConfig => {
  const isTextNode = ["paragraph", "heading", "blockquote"].includes(nodeName);

  if (isTextNode && hasTextSelection) {
    // When there's a text selection in a text node
    return {
      contentType: { state: "enabled" },
      bold: { state: "enabled" },
      italic: { state: "enabled" },
      quote: { state: "hidden" },
      orderedList: { state: "hidden" },
      unorderedList: { state: "hidden" },
      link: { state: "enabled" },
      variable: { state: "enabled" },
      ...msteamsCommonConfigs,
    };
  }

  if (isTextNode && !hasTextSelection) {
    // When a text node is selected but no text selection
    return {
      contentType: { state: "enabled" },
      bold: { state: "hidden" },
      italic: { state: "hidden" },
      quote: { state: "enabled" },
      orderedList: { state: "enabled" },
      unorderedList: { state: "enabled" },
      link: { state: "hidden" },
      variable: { state: "enabled" },
      ...msteamsCommonConfigs,
    };
  }

  switch (nodeName) {
    case "list":
      return {
        contentType: { state: "hidden" },
        bold: { state: hasTextSelection ? "enabled" : "hidden" },
        italic: { state: hasTextSelection ? "enabled" : "hidden" },
        quote: { state: "hidden" },
        orderedList: { state: "enabled" },
        unorderedList: { state: "enabled" },
        link: { state: hasTextSelection ? "enabled" : "hidden" },
        variable: { state: "enabled" },
        ...msteamsCommonConfigs,
      };
    // An Adaptive Card action title is plain text, so label formatting would not be sent.
    case "button":
      return {
        bold: { state: "hidden" },
        italic: { state: "hidden" },
        ...msteamsCommonConfigs,
      };
    default:
      return {
        contentType: { state: "hidden" },
        bold: { state: "hidden" },
        italic: { state: "hidden" },
        quote: { state: "hidden" },
        orderedList: { state: "hidden" },
        unorderedList: { state: "hidden" },
        link: { state: "hidden" },
        variable: { state: "hidden" },
        ...msteamsCommonConfigs,
      };
  }
};

const MSTeamsComponent = forwardRef<HTMLDivElement, MSTeamsProps>(
  (
    {
      theme,
      hidePublish,
      readOnly,
      autofocus = true,
      channels,
      routing,
      headerRenderer,
      render,
      value,
      colorScheme,
      variables,
      variableViewMode,
      disableVariablesAutocomplete = false,
      ...rest
    },
    ref
  ) => {
    const isTemplateLoading = useAtomValue(isTemplateLoadingAtom);
    const isTemplateTransitioning = useAtomValue(isTemplateTransitioningAtom);
    const templateEditor = useAtomValue(templateEditorAtom);
    const { format } = useMSTeamsFormat();
    const isDragging = useAtomValue(isDraggingAtom);

    const [selectedNode, setSelectedNode] = useAtom(selectedNodeAtom);
    const [templateEditorContent, setTemplateEditorContent] = useAtom(templateEditorContentAtom);
    const setPendingAutoSave = useSetAtom(pendingAutoSaveAtom);

    const previewLocale = useAtomValue(previewLocaleAtom);
    const isInitialLoadRef = useRef(true);
    const isMountedRef = useRef(false);
    const isDraggingRef = useRef(isDragging);
    const visibleBlocks = useAtomValue(visibleBlocksAtom);

    // Track text selection state for dynamic config
    const [hasTextSelection, setHasTextSelection] = useState(false);

    // Update text selection state when editor selection changes
    useEffect(() => {
      if (!templateEditor) return;

      const updateSelection = () => {
        try {
          const selection = templateEditor.state?.selection;
          if (selection) {
            const { from, to } = selection;
            setHasTextSelection(from !== to);
          }
        } catch (error) {
          // Ignore errors in test environments
        }
      };

      templateEditor.on("selectionUpdate", updateSelection);
      templateEditor.on("transaction", updateSelection);

      // Initial update
      updateSelection();

      return () => {
        templateEditor.off("selectionUpdate", updateSelection);
        templateEditor.off("transaction", updateSelection);
      };
    }, [templateEditor]);

    useEffect(() => {
      const handleKeyDown = (event: KeyboardEvent) => {
        // Keys meant for the text menu, a popover or the host page.
        if (shouldCanvasIgnoreKey(event)) return;
        if (event.key === "Escape") {
          setSelectedNode(null);
          templateEditor?.commands.blur();
        }
      };

      document.addEventListener("keydown", handleKeyDown);
      return () => document.removeEventListener("keydown", handleKeyDown);
    }, [setSelectedNode, templateEditor]);

    useCanvasTabNavigation(templateEditor, selectedNode, setSelectedNode);

    // Generate dynamic text menu config based on selected node and text selection
    const textMenuConfig = useMemo(() => {
      if (!selectedNode) {
        return msteamsDefaultConfig;
      }
      return getTextMenuConfigForMSTeamsNode(selectedNode.type.name, hasTextSelection, format);
    }, [selectedNode, hasTextSelection, format]);

    // The format decides which blocks the live editor takes: an Adaptive card keeps buttons
    // in a trailing row (and moves any to the end), refuses pasted dividers and turns pasted
    // quotes into plain text; Text refuses pasted buttons. Both read these options at drop/paste time, so no editor rebuild.
    useEffect(() => {
      if (!templateEditor || templateEditor.isDestroyed) return;
      const isCard = format === "adaptive_card";
      const paste = templateEditor.extensionManager?.extensions.find(
        (e) => e.name === MessagingChannelPaste.name
      );
      if (paste) {
        paste.options.blockedNodeTypes = isCard ? ["divider", "imageBlock"] : ["button"];
        paste.options.unwrapNodeTypes = isCard ? ["blockquote"] : [];
      }
      setTrailingTypes(templateEditor, isCard ? ["button"] : null);
      const textOnly = templateEditor.extensionManager?.extensions.find(
        (e) => e.name === MSTeamsCardTextOnly.name
      );
      if (textOnly) textOnly.options.enabled = isCard;
    }, [templateEditor, format]);

    // Filter visible blocks to only include supported types for MSTeams
    const filteredVisibleBlocks = useMemo(() => {
      // MSTeams supports a subset of block types
      const supportedBlocks: BlockElementType[] = ["text", "divider", "button", "list"];
      const blocks = visibleBlocks.filter((block) => {
        const blockType = isPresetReference(block) ? block.type : block;
        return supportedBlocks.includes(blockType as BlockElementType);
      });

      // Appended like Slack's: DEFAULT_VISIBLE_BLOCKS is consumed unfiltered by Email.
      return [...blocks, "jsonnet" as const];
    }, [visibleBlocks]);

    const [items, setItems] = useState<{ Sidebar: VisibleBlockItem[]; Editor: UniqueIdentifier[] }>(
      {
        Sidebar: filteredVisibleBlocks,
        Editor: [],
      }
    );

    // Sync sidebar items with visibleBlocks atom when it changes
    useEffect(() => {
      setItems((prev) => ({
        ...prev,
        Sidebar: filteredVisibleBlocks,
      }));
    }, [filteredVisibleBlocks]);

    const rafId = useRef<number | null>(null);

    usePragmaticDnd({
      items,
      setItems,
    });

    // Function to sync editor items - extracted for reuse
    const syncEditorItems = useCallback((editor: Editor) => {
      // Cancel any pending frame request
      if (rafId.current) {
        cancelAnimationFrame(rafId.current);
      }

      // Use setTimeout to ensure DOM has time to fully update
      setTimeout(() => {
        rafId.current = requestAnimationFrame(() => {
          try {
            // Get the editor DOM element
            const editorDOM = editor?.view.dom;
            if (!editorDOM) {
              console.warn("syncEditorItems: Editor DOM element not found");
              return;
            }

            // Find all rendered node view wrappers - direct children only
            const nodeWrappers = editorDOM.querySelectorAll(
              ".react-renderer > div[data-node-view-wrapper][data-id]"
            );

            // Extract IDs from DOM elements
            const domIds: string[] = [];
            nodeWrappers.forEach((wrapper) => {
              const id = (wrapper as HTMLElement).dataset.id;
              if (id) {
                domIds.push(id);
              }
            });

            // Update the state with the derived IDs from the DOM
            setItems((prevItems) => ({
              Editor: domIds,
              Sidebar: prevItems.Sidebar,
            }));
          } catch (error) {
            console.error("Error syncing editor items:", error);
            setItems((prev) => ({ ...prev })); // Avoid resetting state on error
          }
        });
      }, 50); // Small delay to let DOM updates settle
    }, []);

    // Track component mount status
    useEffect(() => {
      isMountedRef.current = true;
      return () => {
        isMountedRef.current = false;
      };
    }, []);

    // Update isDraggingRef when isDragging changes
    useEffect(() => {
      isDraggingRef.current = isDragging;
    }, [isDragging]);

    // Sync items when editor updates
    useEffect(() => {
      const updateItems = () => {
        if (templateEditor) {
          syncEditorItems(templateEditor);
        }
      };

      // Listen to multiple editor events to catch all update scenarios
      templateEditor?.on("update", updateItems);
      templateEditor?.on("selectionUpdate", updateItems);
      templateEditor?.on("create", updateItems);
      templateEditor?.on("transaction", updateItems);

      // Initial call to populate items immediately if editor is ready
      if (templateEditor && !templateEditor.isDestroyed) {
        updateItems();
      }

      // Listen for node duplication events
      const handleNodeDuplicated = (_event: CustomEvent) => {
        updateItems();
      };
      document.addEventListener("node-duplicated", handleNodeDuplicated as EventListener);

      // Cleanup
      return () => {
        templateEditor?.off("update", updateItems);
        templateEditor?.off("selectionUpdate", updateItems);
        templateEditor?.off("create", updateItems);
        templateEditor?.off("transaction", updateItems);
        document.removeEventListener("node-duplicated", handleNodeDuplicated as EventListener);
        // Cancel any pending frame request on unmount
        if (rafId.current) {
          cancelAnimationFrame(rafId.current);
        }
      };
    }, [templateEditor, syncEditorItems]);

    // Watch for template loading state changes to re-sync items when content is loaded
    useEffect(() => {
      if (isTemplateLoading === false && templateEditorContent) {
        // Use a slight delay to ensure DOM is fully updated after content loading
        setTimeout(() => {
          if (templateEditor && !templateEditor.isDestroyed) {
            syncEditorItems(templateEditor);
          }
        }, 300);
      }
    }, [isTemplateLoading, templateEditorContent, templateEditor, syncEditorItems]);

    const shouldHandleClick = useCallback(() => {
      return !isDraggingRef.current;
    }, []);

    const EscapeHandlerExtension = Extension.create({
      name: "escapeHandler",
      addKeyboardShortcuts() {
        return {
          Escape: ({ editor }) => {
            const { state, dispatch } = editor.view;
            dispatch(
              state.tr.setSelection(TextSelection.create(state.doc, state.selection.$anchor.pos))
            );
            setSelectedNode(null);
            return false;
          },
        };
      },
    });

    const extensions = useMemo(
      () =>
        [
          ...ExtensionKit({
            setSelectedNode,
            shouldHandleClick,
            variables,
            disableVariablesAutocomplete,
            textMarks: { underline: "disabled", strike: "disabled" },
          }),
          MessagingChannelPaste.configure({ headingBehavior: "strip" }),
          // Teams sends every button in one row after the message, so they drop there.
          // Trailing types follow the format (see the effect that sets them); buttons
          // drag by the whole button, since a grip would sit on the next one in the row.
          DropRules.configure({
            wholeDragTypes: ["button"],
            layoutTrailingDrop: true,
          }),
          MSTeamsCardTextOnly,
          // A button's label is edited in its sidebar form only.
          MSTeamsButtonLabelLock,
          EscapeHandlerExtension,
        ].filter((e): e is AnyExtension => e !== undefined),
      [
        EscapeHandlerExtension,
        setSelectedNode,
        shouldHandleClick,
        variables,
        disableVariablesAutocomplete,
      ]
    );

    const shouldHandleUpdate = useContentUpdateFilter(templateEditor);
    const onUpdateHandler = useCallback(
      ({ editor, transaction }: { editor: Editor; transaction?: Transaction }) => {
        // A click marks the selected block; re-converting then saves a reshaped copy.
        if (!editor || isTemplateTransitioning || !shouldHandleUpdate(transaction)) {
          return;
        }

        // Handle new templates by creating initial structure
        if (!templateEditorContent) {
          const elemental = convertTiptapToElemental(editor.getJSON() as TiptapDoc);

          const newContent = {
            version: "2022-01-01" as const,
            elements: [
              {
                type: "channel" as const,
                channel: "msteams" as const,
                elements: elemental,
              },
            ],
          };
          setTemplateEditorContent(newContent);
          setPendingAutoSave(newContent);
          return;
        }

        // Prevent updates during rapid typing by debouncing
        const currentJson = editor.getJSON() as TiptapDoc;
        const elemental = convertTiptapToElemental(currentJson);

        const newContent = updateElemental(templateEditorContent, {
          elements: elemental,
          channel: "msteams",
        });

        // Only update if there's a meaningful difference in structure, not just content
        const currentElementalStr = JSON.stringify(templateEditorContent.elements);
        const newElementalStr = JSON.stringify(newContent.elements);

        if (currentElementalStr !== newElementalStr) {
          setTemplateEditorContent(newContent);
          setPendingAutoSave(newContent);
        }
      },
      [
        templateEditorContent,
        setTemplateEditorContent,
        setPendingAutoSave,
        isTemplateTransitioning,
        shouldHandleUpdate,
      ]
    );

    const previewData = useHandlebarsPreviewData(variableViewMode, variables, "msteams");

    const content = useMemo(() => {
      const element = getOrCreateMSTeamsElement(value);

      let elementalForConversion = {
        version: "2022-01-01" as const,
        elements: [element],
      };

      if (previewLocale) {
        elementalForConversion =
          (applyLocaleToContent(
            elementalForConversion,
            previewLocale
          ) as typeof elementalForConversion) ?? elementalForConversion;
      }

      return convertElementalToTiptap(elementalForConversion, { channel: "msteams", previewData });
    }, [value, previewLocale, previewData]);

    return (
      <MainLayout
        theme={theme}
        colorScheme={colorScheme}
        isLoading={Boolean(isTemplateLoading && isInitialLoadRef.current)}
        readOnly={readOnly}
        Header={
          headerRenderer ? (
            headerRenderer({ hidePublish, channels, routing })
          ) : (
            <Channels hidePublish={hidePublish} channels={channels} routing={routing} />
          )
        }
        ref={ref}
        {...rest}
      >
        <>
          {render?.({
            content,
            extensions,
            editable: !readOnly,
            autofocus: !readOnly && autofocus,
            onUpdate: onUpdateHandler,
            items,
            selectedNode,
            setSelectedNode,
            msteamsEditor: templateEditor,
            textMenuConfig,
            clearSelection: () => {
              if (templateEditor) clearCanvasSelection(templateEditor, setSelectedNode);
            },
          })}
        </>
      </MainLayout>
    );
  }
);

export const MSTeams = memo(MSTeamsComponent);
