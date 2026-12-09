import type { ElementalTextContentNode } from "@/types/elemental.types";
import { convertElementsArrayToTiptapNodes } from "@/lib/utils/convertElementalToTiptap/convertElementalToTiptap";
import { cn } from "@/lib/utils";
import { Color } from "@/components/extensions/Color/Color";
import { TextBackgroundColor } from "@/components/extensions/TextBackgroundColor";
import { FontSize } from "@/components/extensions/FontSize";
import { HandlebarsExpressionNode } from "@/components/extensions/HandlebarsExpression";
import { InlineImage } from "@/components/extensions/InlineImage";
import { VariableNode, VariableInputRule, VariablePaste } from "@/components/extensions/Variable";
import { setVariableViewMode } from "@/components/extensions/Variable/variable-storage.utils";
import { segmentText } from "@/lib/utils/handlebars/segmentText";
import { TextColorButton } from "@/components/ui/TextMenu/components/TextColorButton";
import TiptapDocument from "@tiptap/extension-document";
import TiptapHardBreak from "@tiptap/extension-hard-break";
import { Link as TiptapLink } from "@tiptap/extension-link";
import TiptapParagraph from "@tiptap/extension-paragraph";
import TiptapPlaceholder from "@tiptap/extension-placeholder";
import TiptapText from "@tiptap/extension-text";
import TiptapTextStyle from "@tiptap/extension-text-style";
import TiptapUnderline from "@tiptap/extension-underline";
import { StarterKit } from "@tiptap/starter-kit";
import { BubbleMenu, EditorContent, useEditor } from "@tiptap/react";
import { Bold, Italic, Link, Strikethrough, Trash2, Underline } from "lucide-react";
import * as React from "react";
import { useCallback, useEffect, useRef, useState } from "react";

export interface TranslationEditorToolbarConfig {
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strikethrough?: boolean;
  textColor?: boolean;
  link?: boolean;
}

export interface TranslationEditorProps {
  /** Elemental inline elements (rich text). Takes priority over `value`. */
  elements?: ElementalTextContentNode[];
  /** Plain string value (used when `elements` is not provided) */
  value?: string;
  /** Whether the editor is read-only */
  readOnly?: boolean;
  /** Placeholder text for empty editors */
  placeholder?: string;
  /** Called when the editor content changes (plain text) */
  onChange?: (value: string) => void;
  /** Additional CSS class names */
  className?: string;
  /** Controls which toolbar items are visible. Omit or pass undefined for all items. Pass false per key to hide. */
  toolbarConfig?: TranslationEditorToolbarConfig | false;
}

function textToTiptapNodes(text: string): Record<string, unknown>[] {
  return segmentText(text).map((segment) => {
    if (segment.type === "text") return { type: "text", text: segment.text };
    if (segment.type === "variable") {
      return { type: "variable", attrs: { id: segment.name, isInvalid: segment.isInvalid } };
    }
    return {
      type: "handlebarsExpression",
      attrs: {
        raw: segment.raw,
        kind: segment.kind,
        name: segment.name,
        isInvalid: segment.isInvalid,
      },
    };
  });
}

function elementalToTiptapContent(elements?: ElementalTextContentNode[], value?: string) {
  if (elements && elements.length > 0) {
    try {
      const nodes = convertElementsArrayToTiptapNodes(elements);
      if (nodes.length > 0) {
        return {
          type: "doc",
          content: [{ type: "paragraph", content: nodes }],
        };
      }
    } catch {
      // Fall through to plain text
    }
  }

  if (value) {
    const nodes = textToTiptapNodes(value);
    return {
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: nodes.length > 0 ? nodes : [{ type: "text", text: value }],
        },
      ],
    };
  }

  return { type: "doc", content: [{ type: "paragraph" }] };
}

function extractPlainText(json: Record<string, unknown>): string {
  const content = json.content as Array<Record<string, unknown>> | undefined;
  if (!content) return "";

  return content
    .map((block) => {
      const children = block.content as Array<Record<string, unknown>> | undefined;
      if (!children) return "";
      return children
        .map((node) => {
          if (node.type === "text") return (node.text as string) || "";
          if (node.type === "variable") {
            const variableId = (node.attrs as { id?: string } | undefined)?.id || "";
            return `{{${variableId}}}`;
          }
          if (node.type === "handlebarsExpression") {
            return (node.attrs as { raw?: string } | undefined)?.raw || "";
          }
          if (node.type === "hardBreak") return "\n";
          return "";
        })
        .join("");
    })
    .join("\n");
}

export const TranslationEditor: React.FC<TranslationEditorProps> = ({
  elements,
  value,
  readOnly = false,
  placeholder,
  onChange,
  className,
  toolbarConfig,
}) => {
  const showToolbar = toolbarConfig !== false;
  const tb = typeof toolbarConfig === "object" && toolbarConfig ? toolbarConfig : {};
  const showBold = showToolbar && tb.bold !== false;
  const showItalic = showToolbar && tb.italic !== false;
  const showUnderline = showToolbar && tb.underline !== false;
  const showStrike = showToolbar && tb.strikethrough !== false;
  const showColor = showToolbar && tb.textColor !== false;
  const showLink = showToolbar && tb.link !== false;
  const isUpdatingFromProps = useRef(false);
  const lastValueRef = useRef(value ?? "");

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      TiptapDocument,
      TiptapParagraph.configure({
        HTMLAttributes: { class: "courier-m-0 courier-leading-normal" },
      }),
      TiptapText,
      StarterKit.configure({
        document: false,
        paragraph: false,
        text: false,
        hardBreak: false,
        dropcursor: false,
        gapcursor: false,
        heading: false,
        horizontalRule: false,
        code: false,
        codeBlock: false,
        blockquote: false,
        bulletList: false,
        orderedList: false,
        listItem: false,
        history: { newGroupDelay: 100 },
      }),
      // Every mark stays in the schema even when its button is hidden. A
      // toolbarConfig only decides what the user can apply; content already in
      // the template can carry any mark, and a mark the schema doesn't know
      // makes ProseMirror throw on the whole document — TipTap catches it and
      // renders an empty one instead, so the cell silently goes blank.
      TiptapTextStyle,
      Color,
      // Load and show a run's background color and size, so a host reading the
      // cell back gets them; authoring stays off, as a translation cell has no
      // button for either.
      TextBackgroundColor.configure({ enabled: false }),
      FontSize.configure({ enabled: false }),
      TiptapUnderline,
      TiptapLink.configure({
        openOnClick: false,
        HTMLAttributes: { class: "link" },
      }),
      TiptapHardBreak.extend({
        addKeyboardShortcuts() {
          return {
            ...this.parent?.(),
            Enter: () => this.editor.commands.setHardBreak(),
          };
        },
      }).configure({ keepMarks: true }),
      // Configured, not shared: TipTap keeps an extension's storage on the extension
      // instance, so two editors built from the same one share it — and the variable
      // view mode lives there. Preview & Test leaving a tab in `wysiwyg` put every
      // other editor in the tab into preview, including the /localize cells.
      VariableNode.configure(),
      HandlebarsExpressionNode.configure(),
      InlineImage,
      VariableInputRule.configure(),
      VariablePaste.configure(),
      ...(placeholder
        ? [
            TiptapPlaceholder.configure({
              placeholder,
              emptyEditorClass: "is-editor-empty",
              emptyNodeClass: "is-empty",
            }),
          ]
        : []),
    ],
    content: elementalToTiptapContent(elements, value),
    editable: !readOnly,
    editorProps: {
      attributes: { class: "courier-outline-none" },
      handleKeyDown: () => false,
    },
    onCreate: ({ editor: ed }) => {
      // A translation cell always shows its expressions. Said outright rather
      // than inherited, so nothing another editor did can leave a cell drawing
      // its expressions as nothing — where a Backspace deletes what cannot be
      // seen.
      setVariableViewMode(ed, "show-variables");
      ed.view.dispatch(ed.state.tr.setMeta("variableViewModeChanged", true));
    },
    onUpdate: ({ editor: ed }) => {
      if (isUpdatingFromProps.current) return;
      const newValue = extractPlainText(ed.getJSON());
      if (newValue !== lastValueRef.current) {
        lastValueRef.current = newValue;
        onChange?.(newValue);
      }
    },
  });

  const prevElementsRef = useRef(elements);

  useEffect(() => {
    if (!editor) return;

    if (elements && elements.length > 0) {
      if (prevElementsRef.current !== elements) {
        prevElementsRef.current = elements;
        isUpdatingFromProps.current = true;
        const content = elementalToTiptapContent(elements);
        editor.commands.setContent(content);
        isUpdatingFromProps.current = false;
      }
      return;
    }

    if (value === undefined || value === lastValueRef.current) return;

    isUpdatingFromProps.current = true;
    lastValueRef.current = value;

    const timeoutId = setTimeout(() => {
      editor.commands.setContent(elementalToTiptapContent(undefined, value));
      isUpdatingFromProps.current = false;
    }, 0);

    return () => clearTimeout(timeoutId);
  }, [editor, value, elements]);

  useEffect(() => {
    if (editor) {
      editor.setEditable(!readOnly);
    }
  }, [editor, readOnly]);

  const shouldShowBubbleMenu = useCallback(
    ({ editor: ed }: { editor: typeof editor }) => {
      if (!ed || readOnly) return false;
      return !ed.state.selection.empty;
    },
    [readOnly]
  );

  const [linkUrl, setLinkUrl] = useState("");
  const [showLinkInput, setShowLinkInput] = useState(false);
  const linkInputRef = useRef<HTMLInputElement>(null);

  const handleLinkToggle = useCallback(() => {
    if (!editor) return;

    if (showLinkInput) {
      setShowLinkInput(false);
      setLinkUrl("");
      editor.chain().focus().run();
      return;
    }

    let existingHref = editor.getAttributes("link").href || "";
    if (!existingHref) {
      const { from, to } = editor.state.selection;
      editor.state.doc.nodesBetween(from, to, (node) => {
        if (existingHref) return false;
        const linkMark = node.marks?.find((m) => m.type.name === "link");
        if (linkMark?.attrs.href) {
          existingHref = linkMark.attrs.href;
        }
      });
    }
    setLinkUrl(existingHref);
    setShowLinkInput(true);
    setTimeout(() => linkInputRef.current?.focus({ preventScroll: true }), 0);
  }, [editor, showLinkInput]);

  const handleLinkSubmit = useCallback(() => {
    if (!editor) return;

    if (linkUrl.trim()) {
      const href =
        linkUrl.startsWith("http://") ||
        linkUrl.startsWith("https://") ||
        linkUrl.startsWith("mailto:")
          ? linkUrl.trim()
          : `https://${linkUrl.trim()}`;
      editor.chain().focus().setLink({ href }).run();
    } else {
      editor.chain().focus().unsetLink().run();
    }
    setShowLinkInput(false);
    setLinkUrl("");
  }, [editor, linkUrl]);

  const handleLinkRemove = useCallback(() => {
    if (!editor) return;
    editor.chain().focus().unsetLink().run();
    setShowLinkInput(false);
    setLinkUrl("");
  }, [editor]);

  const handleColorChange = useCallback(
    (color: string) => {
      if (!editor) return;
      if (color === "transparent" || !color) {
        editor.chain().focus().unsetColor().run();
      } else {
        editor.chain().focus().setColor(color).run();
      }
    },
    [editor]
  );

  return (
    <div
      className={cn(
        "translation-editor",
        "[&_.tiptap]:courier-outline-none [&_.tiptap]:courier-border-none [&_.ProseMirror]:courier-py-0",
        "[&_.is-empty]:before:courier-text-neutral-400 [&_.is-empty]:before:courier-content-[attr(data-placeholder)] [&_.is-empty]:before:courier-float-left [&_.is-empty]:before:courier-h-0 [&_.is-empty]:before:courier-pointer-events-none",
        // A run's background colour is a light tint drawn for the email's dark
        // body text. Without its own text colour, the run here would inherit
        // the cell's text colour, near-white in dark mode, and be unreadable.
        // An inline `color` on the same span still wins over this class.
        "[&_[data-background-color]]:courier-text-neutral-900",
        readOnly
          ? "courier-cursor-default [&_*]:courier-cursor-default"
          : "courier-cursor-text [&_.ProseMirror]:courier-cursor-text",
        className
      )}
    >
      {editor && !readOnly && showToolbar && (
        <BubbleMenu
          editor={editor}
          shouldShow={shouldShowBubbleMenu}
          tippyOptions={{ placement: "top", offset: [0, 8] }}
        >
          <div className="courier-rounded-lg courier-border courier-border-neutral-200 courier-bg-white courier-shadow-md dark:courier-border-neutral-700 dark:courier-bg-neutral-800">
            <div className="courier-flex courier-items-center courier-gap-0.5 courier-p-0.5">
              {showBold && (
                <MenuButton
                  onClick={() => editor.chain().focus().toggleBold().run()}
                  active={editor.isActive("bold")}
                  title="Bold"
                >
                  <Bold className="courier-h-4 courier-w-4" strokeWidth={1.25} />
                </MenuButton>
              )}
              {showItalic && (
                <MenuButton
                  onClick={() => editor.chain().focus().toggleItalic().run()}
                  active={editor.isActive("italic")}
                  title="Italic"
                >
                  <Italic className="courier-h-4 courier-w-4" strokeWidth={1.25} />
                </MenuButton>
              )}
              {showUnderline && (
                <MenuButton
                  onClick={() => editor.chain().focus().toggleUnderline().run()}
                  active={editor.isActive("underline")}
                  title="Underline"
                >
                  <Underline className="courier-h-4 courier-w-4" strokeWidth={1.25} />
                </MenuButton>
              )}
              {showStrike && (
                <MenuButton
                  onClick={() => editor.chain().focus().toggleStrike().run()}
                  active={editor.isActive("strike")}
                  title="Strikethrough"
                >
                  <Strikethrough className="courier-h-4 courier-w-4" strokeWidth={1.25} />
                </MenuButton>
              )}
              {showColor && (
                <TextColorButton
                  color={editor.getAttributes("textStyle").color}
                  onChange={handleColorChange}
                />
              )}
              {showLink && (
                <>
                  <div className="courier-mx-0.5 courier-h-4 courier-w-px courier-bg-neutral-200 dark:courier-bg-neutral-700" />
                  <MenuButton
                    onClick={handleLinkToggle}
                    active={editor.isActive("link")}
                    title="Link"
                  >
                    <Link className="courier-h-4 courier-w-4" strokeWidth={1.25} />
                  </MenuButton>
                </>
              )}
            </div>
            {showLinkInput && (
              <form
                className="courier-flex courier-items-center courier-gap-1 courier-border-t courier-border-neutral-200 courier-px-1.5 courier-py-1 dark:courier-border-neutral-700"
                onSubmit={(e) => {
                  e.preventDefault();
                  handleLinkSubmit();
                }}
              >
                <input
                  ref={linkInputRef}
                  type="text"
                  value={linkUrl}
                  onChange={(e) => setLinkUrl(e.target.value)}
                  onMouseDown={(e) => e.stopPropagation()}
                  placeholder="Paste a link..."
                  className="courier-h-6 courier-flex-1 courier-rounded courier-border courier-border-neutral-300 courier-bg-white courier-px-2 courier-text-xs courier-text-neutral-900 courier-outline-none focus:courier-border-blue-500 dark:courier-border-neutral-600 dark:courier-bg-neutral-700 dark:courier-text-white"
                  onKeyDown={(e) => {
                    e.stopPropagation();
                    if (e.key === "Escape") {
                      setShowLinkInput(false);
                      setLinkUrl("");
                      editor.chain().focus().run();
                    }
                  }}
                />
                <MenuButton onClick={handleLinkSubmit} active={false} title="Apply">
                  <span className="courier-text-xs courier-font-medium">OK</span>
                </MenuButton>
                {editor.isActive("link") && (
                  <MenuButton onClick={handleLinkRemove} active={false} title="Remove link">
                    <Trash2 className="courier-h-3.5 courier-w-3.5" strokeWidth={1.5} />
                  </MenuButton>
                )}
              </form>
            )}
          </div>
        </BubbleMenu>
      )}
      <EditorContent editor={editor} />
    </div>
  );
};

const MenuButton: React.FC<{
  onClick: () => void;
  active: boolean;
  title: string;
  children: React.ReactNode;
}> = ({ onClick, active, title, children }) => (
  <button
    type="button"
    title={title}
    onMouseDown={(e) => {
      e.preventDefault();
      onClick();
    }}
    className={cn(
      "courier-flex courier-h-7 courier-w-7 courier-items-center courier-justify-center courier-rounded courier-border-none courier-transition-colors",
      active
        ? "courier-bg-neutral-200 courier-text-neutral-900 dark:courier-bg-neutral-600 dark:courier-text-white"
        : "courier-bg-transparent courier-text-neutral-600 hover:courier-bg-neutral-100 dark:courier-text-neutral-300 dark:hover:courier-bg-neutral-700"
    )}
  >
    {children}
  </button>
);
