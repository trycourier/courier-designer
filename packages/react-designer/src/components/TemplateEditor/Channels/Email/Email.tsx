import { shouldCanvasIgnoreKey } from "@/components/utils/designerKeyTarget";
import { deepActiveElement } from "@/components/utils/editorFocus";
import {
  findBlockPanel,
  findBlockPos,
  getPanelButtons,
  holdsWholeBlock,
  isWholeBlock,
  selectWholeBlock,
} from "@/components/ui/SortableItemWrapper/blockActions";
import { BrandEditorContentAtom, BrandEditorFormAtom } from "@/components/BrandEditor/store";
import { MainLayout } from "@/components/ui/MainLayout";
import { selectedNodeAtom, setNodeConfigAtom } from "@/components/ui/TextMenu/store";
import type { TiptapDoc } from "@/lib/utils";
import { applyLocaleToContent, convertElementalToTiptap, getTitleForChannel } from "@/lib/utils";
import type { ChannelType } from "@/store";
import type { ElementalNode } from "@/types/elemental.types";
import type { Node } from "@tiptap/pm/model";
import type { Editor } from "@tiptap/react";
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import type { HTMLAttributes } from "react";
import { forwardRef, memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useEmailBackgroundColors } from "../../hooks/useEmailBackgroundColors";
import { useEmailDocumentStyles } from "../../hooks/useEmailDocumentStyles";
import { useEmailFontFamily } from "../../hooks/useEmailFontFamily";
import { useGoogleFontLoader } from "../../hooks/useGoogleFontLoader";
import { parseFontFamily } from "@/lib/utils/fontFamily";
import type { FontEntry } from "@/types/font.types";
import type { MessageRouting, TenantData } from "../../../Providers/store";
import { brandApplyAtom, isTemplateLoadingAtom, templateDataAtom } from "../../../Providers/store";
import { getTextMenuConfigForNode } from "../../../ui/TextMenu/config";
import {
  templateEditorAtom,
  isTemplateTransitioningAtom,
  subjectAtom,
  templateEditorContentAtom,
  previewLocaleAtom,
  visibleBlocksAtom,
  getFormUpdating,
  type VisibleBlockItem,
} from "../../store";
import type { TemplateEditorProps } from "../../TemplateEditor";
import { Channels } from "../Channels";
import { usePragmaticDnd } from "../../hooks/usePragmaticDnd";
import { useSyncEditorItems } from "../../hooks/useSyncEditorItems";
import { useHandlebarsPreviewData } from "@/hooks/useHandlebarsPreviewData";

interface BrandSettingsData {
  brandColor?: string;
  textColor?: string;
  subtleColor?: string;
  headerStyle: "border" | "plain";
  logo?: string;
  link?: string;
  facebookLink?: string;
  linkedinLink?: string;
  instagramLink?: string;
  mediumLink?: string;
  xLink?: string;
}

export interface EmailProps
  extends Pick<
      TemplateEditorProps,
      | "hidePublish"
      | "brandEditor"
      | "channels"
      | "variables"
      | "variableViewMode"
      | "disableVariablesAutocomplete"
      | "theme"
      | "routing"
      | "value"
      | "colorScheme"
      | "readOnly"
    >,
    Omit<HTMLAttributes<HTMLDivElement>, "value" | "onChange"> {
  /**
   * Extra loading gate, OR-ed with the editor's own template loading state.
   * A host that resolves data of its own before the canvas is faithful — a
   * brand, say — can hold the loading overlay up instead of showing a
   * half-styled preview. Passing `false` never hides the editor's own loading
   * state.
   *
   * The overlay only *covers* the canvas: children still mount, paint, measure
   * and fetch, so this hides a half-styled preview rather than deferring its
   * side effects.
   *
   * A gate held through this prop starts below the toolbar, leaving the channel
   * tabs, Publish button and any host controls interactive — unlike the editor's
   * own template load, which covers the toolbar too because nothing in it is
   * populated yet.
   *
   * The overlay is also not continuous: `Email` renders nothing at all during a
   * template transition with no content, so a host gate cannot rule out a flash
   * across a template switch.
   *
   * @default false
   */
  isLoading?: boolean;
  /**
   * When false, the editor does not take focus when it mounts. Passed to `render` as `autofocus`.
   * Ignored when read-only.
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
  hidePreviewPanelExitButton?: boolean;
  fonts?: FontEntry[];
  render?: ({
    subject,
    handleSubjectChange,
    selectedNode,
    setSelectedNode,
    previewMode,
    templateEditor,
    ref,
    isBrandApply,
    brandSettings,
    items,
    content,
    syncEditorItems,
    brandEditorContent,
    templateData,
    togglePreviewMode,
    readOnly,
    autofocus,
    emailBackgroundColor,
    emailContentBodyColor,
    handleEmailColorChange,
    emailFontFamily,
    handleFontFamilyChange,
    documentStyles,
  }: {
    subject: string | null;
    handleSubjectChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
    selectedNode: Node | null;
    setSelectedNode: (node: Node | null) => void;
    previewMode: "desktop" | "mobile" | undefined;
    templateEditor: Editor | null;
    ref: React.RefObject<HTMLDivElement> | null;
    isBrandApply: boolean;
    brandSettings: BrandSettingsData | null;
    items: Items;
    content: TiptapDoc | null;
    syncEditorItems: (editor: Editor) => void;
    brandEditorContent: string | null;
    templateData: TenantData | null;
    togglePreviewMode: (mode: "desktop" | "mobile" | undefined) => void;
    hidePreviewPanelExitButton?: boolean;
    readOnly: boolean;
    /** Whether the editor should take focus when it mounts. Always false when read-only. */
    autofocus: boolean;
    emailBackgroundColor: string;
    emailContentBodyColor: string;
    handleEmailColorChange: (key: "background_color" | "content_body_color", value: string) => void;
    emailFontFamily: string;
    emailFallbackFont: string;
    handleFontFamilyChange: (fontFamily: string) => void;
    handleFallbackChange: (fallbackName: string) => void;
    /** Document-level Frame + base typography state (padding, font size, line height). */
    documentStyles: ReturnType<typeof useEmailDocumentStyles>;
  }) => React.ReactNode;
}

type UniqueIdentifier = string | number;

interface Items {
  Editor: UniqueIdentifier[];
  Sidebar: VisibleBlockItem[];
}

export const defaultEmailContent: ElementalNode[] = [
  {
    type: "text",
    align: "left",
    content: "\n",
    text_style: "h1",
  },
  {
    type: "text",
    align: "left",
    content: "",
  },
  {
    type: "image",
    src: "",
  },
];

const EmailComponent = forwardRef<HTMLDivElement, EmailProps>(
  (
    {
      hidePublish,
      theme,
      channels,
      routing,
      render,
      headerRenderer,
      value,
      colorScheme,
      variables,
      variableViewMode,
      readOnly = false,
      autofocus = true,
      hidePreviewPanelExitButton,
      fonts = [],
      isLoading: isHostLoading,
      ...rest
    },
    ref
  ) => {
    const templateEditor = useAtomValue(templateEditorAtom);
    const [selectedNode, setSelectedNode] = useAtom(selectedNodeAtom);
    const [subject, setSubject] = useAtom(subjectAtom);
    const timeoutRef = useRef<{ [key: string]: NodeJS.Timeout }>({});
    const [previewMode, setPreviewMode] = useState<"desktop" | "mobile" | undefined>(
      hidePreviewPanelExitButton ? "desktop" : undefined
    );
    const templateData = useAtomValue(templateDataAtom);
    const isTemplateLoading = useAtomValue(isTemplateLoadingAtom);
    const brandApply = useAtomValue(brandApplyAtom);
    const BrandEditorForm = useAtomValue(BrandEditorFormAtom);
    const currentTabIndexRef = useRef<number>(-1);
    const setNodeConfig = useSetAtom(setNodeConfigAtom);
    const mountedRef = useRef(false);
    // Add a ref to track if content has been loaded from server
    const contentLoadedRef = useRef(false);
    const templateEditorContent = useAtomValue(templateEditorContentAtom);
    const brandEditorContent = useAtomValue(BrandEditorContentAtom);
    const isTemplateTransitioning = useAtomValue(isTemplateTransitioningAtom);
    const visibleBlocks = useAtomValue(visibleBlocksAtom);
    const previewLocale = useAtomValue(previewLocaleAtom);
    const { emailBackgroundColor, emailContentBodyColor, handleEmailColorChange } =
      useEmailBackgroundColors({ isTemplateTransitioning });
    const { emailFontFamily, emailFallbackFont, handleFontFamilyChange, handleFallbackChange } =
      useEmailFontFamily({
        isTemplateTransitioning,
      });
    const documentStyles = useEmailDocumentStyles({ isTemplateTransitioning });

    const primaryFontName = parseFontFamily(emailFontFamily).primary.replace(/'/g, "");
    const matchedFontEntry = fonts.find((f) => f.name === primaryFontName);
    useGoogleFontLoader(matchedFontEntry?.fontUrl);

    // Preload all Google Font stylesheets so switching fonts is instant (no FOUT).
    // The CSS files are small; actual font binaries are only fetched when used.
    useEffect(() => {
      if (!fonts.length) return;
      const PRELOAD_PREFIX = "courier-google-font-preload-";
      const createdIds: string[] = [];
      for (const font of fonts) {
        if (!font.fontUrl) continue;
        const id = PRELOAD_PREFIX + font.name.replace(/\s/g, "-");
        if (document.getElementById(id)) continue;
        const link = document.createElement("link");
        link.id = id;
        link.rel = "stylesheet";
        link.href = font.fontUrl;
        document.head.appendChild(link);
        createdIds.push(id);
      }
      return () => {
        for (const id of createdIds) {
          document.getElementById(id)?.remove();
        }
      };
    }, [fonts]);

    const [items, setItems] = useState<{ Sidebar: VisibleBlockItem[]; Editor: UniqueIdentifier[] }>(
      {
        Editor: [] as UniqueIdentifier[],
        Sidebar: visibleBlocks,
      }
    );

    // Sync sidebar items with visibleBlocks atom when it changes
    useEffect(() => {
      setItems((prev) => ({
        ...prev,
        Sidebar: visibleBlocks,
      }));
    }, [visibleBlocks]);

    // Store the request ID for requestAnimationFrame
    const rafId = useRef<number | null>(null);

    usePragmaticDnd({
      items,
      setItems,
      editor: templateEditor,
    });
    const { syncEditorItems } = useSyncEditorItems({ setItems, rafId, editor: templateEditor });

    // Reset contentLoadedRef when template is transitioning (switching templates)
    useEffect(() => {
      if (isTemplateTransitioning) {
        contentLoadedRef.current = false;
      }
    }, [isTemplateTransitioning]);

    // Track when loading completes to handle the race condition
    // Give content a moment to propagate after loading completes
    const [showContent, setShowContent] = useState(false);
    useEffect(() => {
      // Allow content when loading is complete (false) or not managed (null for standalone usage)
      if (isTemplateLoading === false || isTemplateLoading === null) {
        // Small delay to allow value to propagate before showing default content
        const timer = setTimeout(() => {
          setShowContent(true);
        }, 100);
        return () => clearTimeout(timer);
      } else {
        setShowContent(false);
      }
    }, [isTemplateLoading, showContent]);

    // Update TextMenu configuration when selected node changes
    useEffect(() => {
      if (selectedNode) {
        const nodeName = selectedNode.type.name;
        const config = getTextMenuConfigForNode(nodeName);
        setNodeConfig({ nodeName, config });
      }
    }, [selectedNode, setNodeConfig]);

    // const brandSettings = BrandEditorForm ?? tenantData?.data?.tenant?.brand?.settings;
    const brandSettings: BrandSettingsData = useMemo(() => {
      if (BrandEditorForm) {
        return BrandEditorForm;
      }
      const brandSettings = templateData?.data?.tenant?.brand?.settings;
      return {
        brandColor: brandSettings?.colors?.primary || "#000000",
        textColor: brandSettings?.colors?.secondary || "#000000",
        subtleColor: brandSettings?.colors?.tertiary || "#666666",
        headerStyle: brandSettings?.email?.header?.barColor ? "border" : "plain",
        logo: brandSettings?.email?.header?.logo?.image,
        link: brandSettings?.email?.header?.logo?.href,
        facebookLink: brandSettings?.email?.footer?.social?.facebook?.url,
        linkedinLink: brandSettings?.email?.footer?.social?.linkedin?.url,
        instagramLink: brandSettings?.email?.footer?.social?.instagram?.url,
        mediumLink: brandSettings?.email?.footer?.social?.medium?.url,
        xLink: brandSettings?.email?.footer?.social?.twitter?.url,
      };
    }, [BrandEditorForm, templateData]);

    const isBrandApply = brandApply && Boolean(brandSettings);

    // Cleanup function for timeouts
    const cleanupTimeouts = useCallback(() => {
      Object.values(timeoutRef.current).forEach((timeout) => clearTimeout(timeout));
      timeoutRef.current = {};
    }, []);

    // Cleanup timeouts on unmount
    useEffect(() => {
      return () => {
        cleanupTimeouts();
      };
    }, [cleanupTimeouts]);

    useEffect(() => {
      const handleKeyPress = (event: KeyboardEvent) => {
        // Keys meant for the text menu, a popover or the host page.
        if (shouldCanvasIgnoreKey(event)) return;

        if (event.key === "Escape") {
          setSelectedNode(null);
          templateEditor?.commands.blur();
          currentTabIndexRef.current = -1;
        }

        // Handle Tab navigation between blocks
        if (event.key === "Tab" && templateEditor) {
          // Tab past the last button of a block's actions panel goes on to the
          // next block (the panel moves between its own buttons).
          const leavingPanel = !!deepActiveElement()?.closest(".courier-actions-panel");

          // Exception: If focus is in a sidebar form field, allow normal form navigation
          const activeElement = document.activeElement;
          const isFormElement =
            activeElement instanceof HTMLInputElement ||
            activeElement instanceof HTMLTextAreaElement ||
            activeElement instanceof HTMLSelectElement ||
            activeElement?.closest("[data-sidebar-form]") !== null;

          if (isFormElement) {
            // Don't prevent default - let normal form tab navigation work
            return;
          }

          // Tab from a block selected as a whole moves into its actions panel:
          // an image or divider the editor holds as a node selection, or a block
          // the canvas blurred the editor for (custom code, a column). A caret in
          // text keeps Tab for moving between blocks.
          const selectedId = selectedNode?.attrs?.id as string | undefined;
          const selectedPos = selectedId ? findBlockPos(templateEditor, selectedId) : null;
          if (
            !event.shiftKey &&
            !leavingPanel &&
            selectedPos !== null &&
            (templateEditor.isFocused
              ? holdsWholeBlock(templateEditor, selectedPos)
              : !activeElement || activeElement === document.body)
          ) {
            const [firstAction] = getPanelButtons(findBlockPanel(templateEditor, selectedId));
            if (firstAction) {
              event.preventDefault();
              firstAction.focus();
              return;
            }
          }

          // Exception: If cursor is inside a list, let the List extension handle Tab for nesting
          // Check both isActive and the actual selection state
          const { $from } = templateEditor.state.selection;
          let inList = templateEditor.isActive("list") || templateEditor.isActive("listItem");

          // Also check by traversing the node hierarchy at cursor position
          if (!inList) {
            for (let d = $from.depth; d >= 0; d--) {
              const nodeName = $from.node(d).type.name;
              if (nodeName === "list" || nodeName === "listItem") {
                inList = true;
                break;
              }
            }
          }

          if (inList && !leavingPanel) {
            // Don't prevent default - let the List extension's Tab handler run
            return;
          }

          event.preventDefault();

          let currentIndex = -1;
          if (selectedNode) {
            // Use your logic to find the index by ID
            templateEditor.state.doc.content.forEach((node, _offset, index) => {
              if (selectedNode.attrs.id === node.attrs.id) {
                currentIndex = index;
              }
            });
          }

          // If no node was selected or the selected node couldn't be found by ID,
          // default to the first node (or perhaps use cursor position as a fallback?)
          if (currentIndex === -1) {
            currentIndex = 0;
          }

          const doc = templateEditor.state.doc;

          // Determine target index based on Tab or Shift+Tab
          let targetIndex;
          if (!event.shiftKey) {
            // Tab: move to next node
            targetIndex = (currentIndex + 1) % doc.childCount;
          } else {
            // Shift+Tab: move to previous node
            targetIndex = (currentIndex - 1 + doc.childCount) % doc.childCount;
          }

          // Select the new node
          if (targetIndex !== currentIndex || selectedNode === null) {
            const targetNode = doc.child(targetIndex);

            // Update the selected node state
            setSelectedNode(targetNode);

            const isTextBlock = ["paragraph", "heading"].includes(targetNode.type.name);
            if (isTextBlock) {
              let nodePos = 0;
              for (let i = 0; i < targetIndex; i++) {
                nodePos += doc.child(i).nodeSize;
              }
              const endOfContent = nodePos + targetNode.nodeSize - 1;
              templateEditor.chain().setTextSelection(endOfContent).focus().run();
            } else if (isWholeBlock(targetNode)) {
              let nodePos = 0;
              for (let i = 0; i < targetIndex; i++) {
                nodePos += doc.child(i).nodeSize;
              }
              // As a click does: the editor's node selection, so the keys work on it.
              selectWholeBlock(templateEditor, nodePos);
            } else {
              templateEditor.commands.blur();
            }
          }
        }
      };

      document.addEventListener("keydown", handleKeyPress);
      return () => {
        document.removeEventListener("keydown", handleKeyPress);
      };
    }, [templateEditor, selectedNode, setSelectedNode]);

    useEffect(() => {
      if (isTemplateLoading !== false || isTemplateTransitioning) {
        return;
      }
      const content = templateEditorContent ?? "";
      if (content) {
        const localizedContent = previewLocale
          ? (applyLocaleToContent(content, previewLocale) ?? content)
          : content;
        const newSubject = getTitleForChannel(localizedContent, "email");
        setSubject(newSubject || "");
      }

      const timerId = setTimeout(() => {
        if (!templateEditor || templateEditor.isDestroyed) return;
        if (getFormUpdating()) return;

        // Set initial selection if document has only one node. Not when the
        // host turned autofocus off: selecting opens the block's sidebar form,
        // and an HTML block's code editor takes focus as it mounts.
        if (autofocus && templateEditor.state.doc.childCount === 1) {
          const firstNode = templateEditor.state.doc.child(0);
          setSelectedNode(firstNode);
        }
      }, 0);

      return () => clearTimeout(timerId);
    }, [
      templateData,
      isTemplateLoading,
      isTemplateTransitioning,
      templateEditor,
      setSubject,
      setSelectedNode,
      templateEditorContent,
      previewLocale,
      autofocus,
    ]);

    // Watch for tenant data loading state changes to re-sync items when content is loaded
    useEffect(() => {
      if (isTemplateLoading === false && templateData && !contentLoadedRef.current) {
        contentLoadedRef.current = true;
        // Use a slight delay to ensure DOM is fully updated after content loading
        setTimeout(() => {
          if (templateEditor && !templateEditor.isDestroyed) {
            syncEditorItems(templateEditor); // Call our sync function
          }
        }, 300); // Delay to ensure rendering completes
      }
    }, [isTemplateLoading, templateData, templateEditor, syncEditorItems]); // Added syncEditorItems dependency

    useEffect(() => {
      mountedRef.current = true;
      return () => {
        mountedRef.current = false;
      };
    }, []);

    const togglePreviewMode = useCallback(
      (mode: "desktop" | "mobile" | undefined) => {
        const defaultMode = previewMode === undefined ? "desktop" : undefined;
        const newPreviewMode = mode || defaultMode;

        setPreviewMode(newPreviewMode);

        setSelectedNode(null);

        // Set editor to readonly when in preview mode
        if (newPreviewMode) {
          templateEditor?.setEditable(false);
        } else {
          templateEditor?.setEditable(true);
        }
      },
      [templateEditor, previewMode, setPreviewMode, setSelectedNode]
    );

    const handleSubjectChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      setSubject(e.target.value);
    };

    const previewData = useHandlebarsPreviewData(variableViewMode, variables, "email");

    const content = useMemo(() => {
      if (isTemplateLoading !== false || !showContent) {
        return null;
      }

      const hasValidValue = value && value.elements && value.elements.length > 0;
      if (hasValidValue) {
        contentLoadedRef.current = true;
      }

      let element: ElementalNode | undefined = undefined;

      if (hasValidValue) {
        // We have content from the API - try to find email channel
        element = value.elements.find(
          (el): el is ElementalNode & { type: "channel"; channel: "email" } =>
            el.type === "channel" && el.channel === "email"
        );
      }

      if (!element) {
        element = {
          type: "channel",
          channel: "email",
          elements: defaultEmailContent,
        };
      }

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

      return convertElementalToTiptap(elementalForConversion, {
        channel: "email",
        previewData,
      });
    }, [value, isTemplateLoading, showContent, previewLocale, previewData]);

    // Prevent rendering during problematic transitions to avoid DOM conflicts
    // Only return null if we're transitioning AND content is null (dangerous state)
    if (isTemplateTransitioning && (templateEditorContent === null || content === null)) {
      return null;
    }

    return (
      <MainLayout
        theme={theme}
        colorScheme={colorScheme}
        isLoading={Boolean(isTemplateLoading) || Boolean(isHostLoading)}
        // Cover the toolbar while the template itself is loading — nothing in it
        // is real yet. Once loaded, a host-held gate leaves it interactive.
        preserveHeaderWhileLoading={!isTemplateLoading}
        readOnly={readOnly}
        Header={
          headerRenderer ? (
            headerRenderer({
              hidePublish,
              channels,
              routing,
            })
          ) : (
            <Channels hidePublish={hidePublish} channels={channels} routing={routing} />
          )
        }
        {...rest}
      >
        <>
          {render?.({
            subject,
            handleSubjectChange,
            selectedNode,
            setSelectedNode,
            previewMode,
            templateEditor,
            ref: ref as React.RefObject<HTMLDivElement>,
            isBrandApply,
            brandSettings,
            items,
            content,
            syncEditorItems,
            brandEditorContent,
            templateData,
            togglePreviewMode,
            hidePreviewPanelExitButton,
            readOnly,
            autofocus: !readOnly && autofocus,
            emailBackgroundColor,
            emailContentBodyColor,
            handleEmailColorChange,
            emailFontFamily,
            emailFallbackFont,
            handleFontFamilyChange,
            handleFallbackChange,
            documentStyles,
          })}
        </>
      </MainLayout>
    );
  }
);

export const Email = memo(EmailComponent);
