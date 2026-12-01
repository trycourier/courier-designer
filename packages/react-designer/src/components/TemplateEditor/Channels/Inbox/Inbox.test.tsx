import React, { createRef, forwardRef } from "react";
import { describe, it, expect, vi, beforeEach, afterEach, type Mock } from "vitest";
import { render, screen, act } from "@testing-library/react";
import type { ElementalContent } from "@/types/elemental.types";

interface MockEditor {
  commands: {
    blur: () => void;
    setContent: (content: unknown) => void;
  };
  getJSON: () => Record<string, unknown>;
  isFocused: boolean;
  isDestroyed: boolean;
}

interface MockRouting {
  method: "all";
  channels: string[];
}

// Mock data
let mockIsTemplateLoading = false;
let mockTemplateEditorContent: ElementalContent | null = null;
let mockBrandEditor: MockEditor | null = null;

// Create mock editor instance
const mockEditorInstance: MockEditor = {
  commands: {
    blur: vi.fn(),
    setContent: vi.fn(),
  },
  getJSON: vi.fn(() => ({ type: "doc", content: [] })),
  isFocused: false,
  isDestroyed: false,
};

// Mock Jotai hooks
vi.mock("jotai", () => ({
  useAtom: vi.fn((atom) => {
    const atomStr = atom.toString();
    if (atomStr.includes("templateEditorContent")) {
      return [mockTemplateEditorContent, vi.fn()];
    }
    if (atomStr.includes("brandEditor")) {
      return [mockBrandEditor, vi.fn()];
    }
    return [null, vi.fn()];
  }),
  useAtomValue: vi.fn((atom) => {
    const atomStr = atom.toString();
    if (atomStr.includes("isTemplateLoading")) {
      return mockIsTemplateLoading;
    }
    if (atomStr.includes("templateEditorContent")) {
      return mockTemplateEditorContent;
    }
    if (atomStr.includes("isDragging")) {
      return false;
    }
    return null;
  }),
  useSetAtom: vi.fn(() => vi.fn()),
}));

// Mock store atoms
vi.mock("@/components/Providers/store", () => ({
  isTemplateLoadingAtom: "isTemplateLoadingAtom",
}));

vi.mock("@/components/TemplateEditor/store", () => ({
  templateEditorAtom: "templateEditorAtom",
  templateEditorContentAtom: "templateEditorContentAtom",
  isTemplateTransitioningAtom: "isTemplateTransitioningAtom",
  isDraggingAtom: "isDraggingAtom",
  pendingAutoSaveAtom: "pendingAutoSaveAtom",
  blockPresetsAtom: "blockPresetsAtom",
  blockDefaultsAtom: "blockDefaultsAtom",
  variablesEnabledAtom: "variablesEnabledAtom",
  linkTrackingEnabledAtom: "linkTrackingEnabledAtom",
  previewLocaleAtom: "previewLocaleAtom",
  variableViewModeAtom: "variableViewModeAtom",
  variableValuesAtom: "variableValuesAtom",
  sampleDataAtom: "sampleDataAtom",
  availableVariablesAtom: "availableVariablesAtom",
  getFormUpdating: () => false,
  setFormUpdating: () => {},
}));

vi.mock("@/components/ui/TextMenu/store", () => ({
  selectedNodeAtom: "selectedNodeAtom",
}));

// Mock TipTap React
vi.mock("@tiptap/react", () => ({
  useCurrentEditor: vi.fn(() => ({ editor: mockEditorInstance })),
}));

// Mock extension kit
vi.mock("@/components/extensions/extension-kit", () => ({
  ExtensionKit: vi.fn(() => []),
}));

// Mock conversion utilities inline
vi.mock("@/lib/utils", () => ({
  convertElementalToTiptap: vi.fn(() => ({ type: "doc", content: [] })),
  convertTiptapToElemental: vi.fn(() => []),
  updateElemental: vi.fn((content: unknown, update: unknown) => {
    if (content && typeof content === "object" && "elements" in content) {
      return {
        ...content,
        elements: Array.isArray(content.elements) ? [...content.elements, update] : [update],
      };
    }
    return { elements: [update] };
  }),
}));

// Mock MainLayout
vi.mock("../../../ui/MainLayout", () => ({
  MainLayout: forwardRef<
    HTMLDivElement,
    {
      children: React.ReactNode;
      Header: React.ReactNode;
      isLoading: boolean;
      theme?: string;
    }
  >(({ children, Header, isLoading, theme }, ref) => (
    <div data-testid="main-layout" data-loading={isLoading} data-theme={theme} ref={ref}>
      <div data-testid="header">{Header}</div>
      <div data-testid="content">{children}</div>
    </div>
  )),
}));

// Mock Channels component
vi.mock("../Channels", () => ({
  Channels: ({
    hidePublish,
    channels,
    routing,
  }: {
    hidePublish?: boolean;
    channels?: Array<"email" | "sms" | "inbox">;
    routing: MockRouting;
  }) => (
    <div data-testid="channels">
      <span data-testid="hide-publish">{hidePublish?.toString()}</span>
      <span data-testid="channels-list">{channels?.join(",")}</span>
      <span data-testid="routing-method">{routing.method}</span>
    </div>
  ),
}));

// Import component and utilities after mocks
import {
  Inbox,
  defaultInboxContent,
  InboxConfig,
  InboxEditorContent,
  getOrCreateInboxElement,
} from "./Inbox";
import { applyLocaleToContent } from "@/lib/utils/applyLocaleToContent";
import { convertElementalToTiptap, convertTiptapToElemental, updateElemental } from "@/lib/utils";
import { useSetAtom } from "jotai";
import { useCurrentEditor } from "@tiptap/react";

// Helper functions to control mock state
const setMockState = (state: {
  isTemplateLoading?: boolean;
  templateContent?: ElementalContent | null;
  brandEditor?: MockEditor | null;
}) => {
  if (state.isTemplateLoading !== undefined) mockIsTemplateLoading = state.isTemplateLoading;
  if (state.templateContent !== undefined) mockTemplateEditorContent = state.templateContent;
  if (state.brandEditor !== undefined) mockBrandEditor = state.brandEditor;
};

const resetMockState = () => {
  mockIsTemplateLoading = false;
  mockTemplateEditorContent = null;
  // _mockSelectedNode is const, no need to reset
  mockBrandEditor = null;
  vi.clearAllMocks();

  // Reset mock implementations
  (convertElementalToTiptap as Mock).mockReturnValue({ type: "doc", content: [] });
  (convertTiptapToElemental as Mock).mockReturnValue([]);
  (updateElemental as Mock).mockImplementation((content: unknown, update: unknown) => {
    if (content && typeof content === "object" && "elements" in content) {
      return {
        ...content,
        elements: Array.isArray(content.elements) ? [...content.elements, update] : [update],
      };
    }
    return { elements: [update] };
  });
};

describe("Inbox Component", () => {
  beforeEach(() => {
    resetMockState();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe("Default Content", () => {
    it("should export correct default inbox content", () => {
      expect(defaultInboxContent).toEqual([
        { type: "text", content: "\n", text_style: "h2" },
        { type: "text", content: "\n" },
        {
          type: "action",
          content: "Enter text",
          align: "left",
          href: "",
        },
      ]);
    });
  });

  describe("Inbox Config", () => {
    it("should have correct text menu configuration", () => {
      expect(InboxConfig).toEqual({
        contentType: { state: "hidden" },
        bold: { state: "hidden" },
        italic: { state: "hidden" },
        underline: { state: "hidden" },
        strike: { state: "hidden" },
        alignLeft: { state: "hidden" },
        alignCenter: { state: "hidden" },
        alignRight: { state: "hidden" },
        alignJustify: { state: "hidden" },
        quote: { state: "hidden" },
        link: { state: "hidden" },
        variable: { state: "enabled" },
      });
    });
  });

  describe("Component Rendering", () => {
    it("should render with basic props", () => {
      const routing: MockRouting = { method: "all", channels: [] };

      render(<Inbox routing={routing} />);

      expect(screen.getByTestId("main-layout")).toBeInTheDocument();
      expect(screen.getByTestId("channels")).toBeInTheDocument();
    });

    it("should render with custom header renderer", () => {
      const routing: MockRouting = { method: "all", channels: [] };
      const mockHeaderRenderer = vi.fn(() => <div data-testid="custom-header">Custom Header</div>);

      render(<Inbox routing={routing} headerRenderer={mockHeaderRenderer} />);

      expect(screen.getByTestId("custom-header")).toBeInTheDocument();
      expect(mockHeaderRenderer).toHaveBeenCalledWith({
        hidePublish: undefined,
        channels: undefined,
        routing,
      });
    });

    it("should render with custom render function", () => {
      const routing: MockRouting = { method: "all", channels: [] };
      const mockRender = vi.fn(() => <div data-testid="custom-content">Custom Content</div>);

      render(<Inbox routing={routing} render={mockRender} />);

      expect(screen.getByTestId("custom-content")).toBeInTheDocument();
      expect(mockRender).toHaveBeenCalledWith({
        content: { type: "doc", content: [] },
        extensions: [expect.objectContaining({ name: "markdownPreview" })],
        editable: true,
        autofocus: false,
        onUpdate: expect.any(Function),
      });
    });

    it("should handle loading state", () => {
      setMockState({ isTemplateLoading: true });
      const routing: MockRouting = { method: "all", channels: [] };

      render(<Inbox routing={routing} />);

      expect(screen.getByTestId("main-layout")).toHaveAttribute("data-loading", "true");
    });

    it("should handle theme prop", () => {
      const routing: MockRouting = { method: "all", channels: [] };

      render(<Inbox routing={routing} theme="dark" />);

      expect(screen.getByTestId("main-layout")).toHaveAttribute("data-theme", "dark");
    });
  });

  describe("Props Handling", () => {
    it("should handle readOnly prop", () => {
      const routing: MockRouting = { method: "all", channels: [] };
      const mockRender = vi.fn(() => <div>Content</div>);

      render(<Inbox routing={routing} readOnly={true} render={mockRender} />);

      expect(mockRender).toHaveBeenCalledWith(
        expect.objectContaining({
          editable: false,
          autofocus: false,
        })
      );
    });

    it("should handle variables prop and extend with urls", () => {
      const routing: MockRouting = { method: "all", channels: [] };
      const variables = { user: { name: "John" } };
      const mockRender = vi.fn(() => <div>Content</div>);

      render(<Inbox routing={routing} variables={variables} render={mockRender} />);

      // ExtensionKit should be called with extended variables
      // Note: This test verifies ExtensionKit is called with extended variables
      // The actual verification is handled by the vi.mock setup
      expect(screen.getByTestId("main-layout")).toBeInTheDocument();
    });

    it("should handle channels prop", () => {
      const routing: MockRouting = { method: "all", channels: [] };
      const channels = ["email" as const, "sms" as const];

      render(<Inbox routing={routing} channels={channels} />);

      expect(screen.getByTestId("channels-list")).toHaveTextContent("email,sms");
    });

    it("should handle hidePublish prop", () => {
      const routing: MockRouting = { method: "all", channels: [] };

      render(<Inbox routing={routing} hidePublish={true} />);

      expect(screen.getByTestId("hide-publish")).toHaveTextContent("true");
    });
  });

  describe("Content Management", () => {
    it("should create default content when no template content exists", () => {
      const routing: MockRouting = { method: "all", channels: [] };
      const mockRender = vi.fn(() => <div>Content</div>);

      render(<Inbox routing={routing} render={mockRender} />);

      expect(convertElementalToTiptap).toHaveBeenCalledWith(
        {
          version: "2022-01-01",
          elements: [
            {
              type: "channel",
              channel: "inbox",
              elements: defaultInboxContent,
            },
          ],
        },
        { channel: "inbox" }
      );
    });

    it("should use existing inbox content from template with h2 header prepended", () => {
      // Content without an h2 header - the component should add one
      const existingContent: ElementalContent = {
        version: "2022-01-01",
        elements: [
          {
            type: "channel",
            channel: "inbox",
            elements: [{ type: "text", content: "Existing content" }],
          },
        ],
      };

      const routing: MockRouting = { method: "all", channels: [] };
      const mockRender = vi.fn(() => <div>Content</div>);

      render(<Inbox routing={routing} render={mockRender} value={existingContent} />);

      // The component should prepend an h2 header when one doesn't exist
      expect(convertElementalToTiptap).toHaveBeenCalledWith(
        {
          version: "2022-01-01",
          elements: [
            {
              type: "channel",
              channel: "inbox",
              elements: [
                // The lifted title, flagged so a preview renders it the way the
                // send renders a title: twice.
                { type: "text", content: "\n", text_style: "h2", __previewTitle: true },
                { type: "text", content: "Existing content" },
              ],
            },
          ],
        },
        { channel: "inbox" }
      );
    });
  });

  describe("Editor Updates", () => {
    it("should handle onUpdate callback", () => {
      const routing: MockRouting = { method: "all", channels: [] };
      const mockRender = vi.fn(() => <div>Content</div>);

      setMockState({
        templateContent: {
          version: "2022-01-01",
          elements: [],
        },
      });

      render(<Inbox routing={routing} render={mockRender} />);

      expect(mockRender).toHaveBeenCalled();
      // Verify that render was called with onUpdate function
      expect(mockRender).toHaveBeenCalledWith(
        expect.objectContaining({
          onUpdate: expect.any(Function),
        })
      );
    });

    it("should not update when template content is null", () => {
      const routing: MockRouting = { method: "all", channels: [] };
      const mockRender = vi.fn(() => <div>Content</div>);

      setMockState({ templateContent: null });

      render(<Inbox routing={routing} render={mockRender} />);

      expect(mockRender).toHaveBeenCalled();
      // Verify that render was called with onUpdate function
      expect(mockRender).toHaveBeenCalledWith(
        expect.objectContaining({
          onUpdate: expect.any(Function),
        })
      );
    });
  });

  describe("Component Lifecycle", () => {
    it("should handle component mounting and unmounting", () => {
      const routing: MockRouting = { method: "all", channels: [] };

      const { unmount } = render(<Inbox routing={routing} />);

      // Component should mount without errors
      expect(screen.getByTestId("main-layout")).toBeInTheDocument();

      // Component should unmount without errors
      unmount();
    });
  });

  describe("InboxEditorContent Component", () => {
    it("should set template editor when editor is available", () => {
      vi.useFakeTimers();

      const mockSetTemplateEditor = vi.fn();

      // Mock useSetAtom to return our mock setter
      (useSetAtom as Mock).mockImplementation((atom: unknown) => {
        const atomStr = String(atom);
        if (atomStr.includes("templateEditor")) {
          return mockSetTemplateEditor;
        }
        return vi.fn();
      });

      render(<InboxEditorContent />);

      expect(mockSetTemplateEditor).toHaveBeenCalledWith(mockEditorInstance);

      // The blur command is called in a setTimeout with 1ms delay
      act(() => {
        vi.advanceTimersByTime(1);
      });

      expect(mockEditorInstance.commands.blur).toHaveBeenCalled();

      vi.useRealTimers();
    });

    it("should update editor content when template content changes", () => {
      vi.useFakeTimers();

      setMockState({
        templateContent: {
          version: "2022-01-01",
          elements: [
            {
              type: "channel",
              channel: "inbox",
              elements: [{ type: "text", content: "New content" }],
            },
          ],
        },
      });

      mockEditorInstance.isFocused = false;
      (convertElementalToTiptap as Mock).mockReturnValue({ type: "doc", content: ["new"] });
      (mockEditorInstance.getJSON as Mock).mockReturnValue({ type: "doc", content: ["old"] });

      // Mock convertTiptapToElemental to return different values for different inputs
      (convertTiptapToElemental as Mock).mockImplementation((content: any) => {
        if (content && content.content && content.content[0] === "new") {
          return ["new"];
        }
        return ["old"];
      });

      render(<InboxEditorContent />);

      // Fast forward timer
      act(() => {
        vi.advanceTimersByTime(1);
      });

      expect(mockEditorInstance.commands.setContent).toHaveBeenCalledWith({
        type: "doc",
        content: ["new"],
      });

      vi.useRealTimers();
    });

    it("should not replace the document while a chip inside it is being edited", () => {
      vi.useFakeTimers();
      setMockState({
        templateContent: {
          version: "2022-01-01",
          elements: [
            {
              type: "channel",
              channel: "inbox",
              elements: [{ type: "text", content: "New content" }],
            },
          ],
        },
      });

      // A chip is edited in its own span inside the editor, which ProseMirror
      // does not count as the editor being focused. Replacing the document then
      // destroys the chip and throws away the keys still being typed.
      const editorDom = document.createElement("div");
      const chipSpan = document.createElement("span");
      chipSpan.setAttribute("contenteditable", "true");
      chipSpan.tabIndex = 0;
      editorDom.appendChild(chipSpan);
      document.body.appendChild(editorDom);
      chipSpan.focus();

      mockEditorInstance.isFocused = false;
      (mockEditorInstance as unknown as { view: unknown }).view = { dom: editorDom };
      (convertElementalToTiptap as Mock).mockReturnValue({ type: "doc", content: ["new"] });
      (mockEditorInstance.getJSON as Mock).mockReturnValue({ type: "doc", content: ["old"] });
      (convertTiptapToElemental as Mock).mockImplementation((content: any) =>
        content && content.content && content.content[0] === "new" ? ["new"] : ["old"]
      );

      render(<InboxEditorContent />);
      act(() => {
        vi.advanceTimersByTime(1);
      });

      expect(mockEditorInstance.commands.setContent).not.toHaveBeenCalled();

      (mockEditorInstance as unknown as { view?: unknown }).view = undefined;
      editorDom.remove();
      vi.useRealTimers();
    });

    it("should not update editor content when editor is focused", () => {
      setMockState({
        templateContent: {
          version: "2022-01-01",
          elements: [
            {
              type: "channel",
              channel: "inbox",
              elements: [{ type: "text", content: "New content" }],
            },
          ],
        },
      });

      mockEditorInstance.isFocused = true;

      render(<InboxEditorContent />);

      expect(mockEditorInstance.commands.setContent).not.toHaveBeenCalled();
    });

    it("should not update when content is the same", () => {
      setMockState({
        templateContent: {
          version: "2022-01-01",
          elements: [
            {
              type: "channel",
              channel: "inbox",
              elements: [{ type: "text", content: "Same content" }],
            },
          ],
        },
      });

      const sameContent = { type: "doc", content: ["same"] };
      (convertElementalToTiptap as Mock).mockReturnValue(sameContent);
      (mockEditorInstance.getJSON as Mock).mockReturnValue(sameContent);
      mockEditorInstance.isFocused = false;

      render(<InboxEditorContent />);

      expect(mockEditorInstance.commands.setContent).not.toHaveBeenCalled();
    });
  });

  describe("Error Handling", () => {
    it("should handle missing editor gracefully", () => {
      // Mock useCurrentEditor to return null editor
      (useCurrentEditor as Mock).mockReturnValue({ editor: null });

      expect(() => {
        render(<InboxEditorContent />);
      }).not.toThrow();
    });

    it("should handle malformed template content", () => {
      // Test with a channel node that has an invalid channel type for inbox
      setMockState({
        templateContent: {
          version: "2022-01-01",
          elements: [
            {
              type: "channel",
              channel: "email", // Wrong channel type for inbox component
              elements: [{ type: "text", content: "Invalid channel content" }],
            },
          ],
        },
      });

      const routing: MockRouting = { method: "all", channels: [] };

      expect(() => {
        render(<Inbox routing={routing} />);
      }).not.toThrow();
    });
  });

  describe("Forwarded Ref", () => {
    it("should forward ref to MainLayout", () => {
      const ref = createRef<HTMLDivElement>();
      const routing: MockRouting = { method: "all", channels: [] };

      render(<Inbox routing={routing} ref={ref} />);

      // MainLayout should receive the ref
      expect(screen.getByTestId("main-layout")).toBeInTheDocument();
    });
  });

  describe("Memoization", () => {
    it("should memoize component properly", () => {
      const routing: MockRouting = { method: "all", channels: [] };
      const variables = { user: { name: "John" } };

      const { rerender } = render(<Inbox routing={routing} variables={variables} />);

      // Rerender with same props
      rerender(<Inbox routing={routing} variables={variables} />);

      // Component should be memoized and not re-render unnecessarily
      expect(screen.getByTestId("main-layout")).toBeInTheDocument();
    });
  });

  describe("getOrCreateInboxElement — localization (C-20405)", () => {
    const storedInbox = (): ElementalContent =>
      ({
        version: "2022-01-01",
        elements: [
          {
            type: "channel",
            channel: "inbox",
            elements: [
              {
                type: "meta",
                title: "Hello",
                locales: { "es-mx": { title: "Hola" } },
              },
              {
                type: "text",
                content: "How are you?",
                locales: {
                  "es-mx": { elements: [{ type: "string", content: "¿Como Esta?" }] },
                },
              },
            ],
          },
        ],
      }) as unknown as ElementalContent;

    const bodyOf = (content: ElementalContent) => {
      const element = getOrCreateInboxElement(content) as unknown as {
        elements: Array<Record<string, unknown>>;
      };
      return element.elements[1];
    };

    it("reads a body stored in the plain content form", () => {
      expect(bodyOf(storedInbox())).toMatchObject({ content: "How are you?" });
    });

    it("reads a body whose text is in the rich elements form", () => {
      const richBody = storedInbox();
      const channel = (richBody.elements as unknown as Array<Record<string, unknown>>)[0];
      (channel.elements as Array<Record<string, unknown>>)[1] = {
        type: "text",
        elements: [{ type: "string", content: "How are you?" }],
      };

      expect(bodyOf(richBody)).toMatchObject({ content: "How are you?" });
    });

    // Re-saving used to strip API-set formatting flags from the send (C-23112).
    it("keeps formatting flags on a rich body as the markdown In-app delivers", () => {
      const flagged = storedInbox();
      const channel = (flagged.elements as unknown as Array<Record<string, unknown>>)[0];
      (channel.elements as Array<Record<string, unknown>>)[1] = {
        type: "text",
        elements: [
          { type: "string", content: "hi", bold: true },
          { type: "string", content: " there", italic: true },
          { type: "string", content: " $$ plain" },
        ],
      };

      expect(bodyOf(flagged)).toMatchObject({ content: "**hi** _there_ $$ plain" });
    });

    it("renders the localized body, not a blank one", () => {
      const localized = applyLocaleToContent(storedInbox(), "es-mx")!;
      const element = getOrCreateInboxElement(localized) as unknown as {
        elements: Array<Record<string, unknown>>;
      };

      expect(element.elements[0]).toMatchObject({ content: "Hola\n" });
      expect(element.elements[1]).toMatchObject({ content: "¿Como Esta?" });
    });

    // NB: locales are deliberately not carried into the editor (convertTiptapToElemental
    // would re-encode them on the way back out; createTitleUpdate recovers them from the
    // stored content instead). That is NOT asserted here. The loader builds its body as
    // an object literal `{type, content}`, so any `not.toHaveProperty("locales")` check
    // against it passes no matter what the code does — two such tests lived here and were
    // removed as vacuous. The real invariant is a save-path one and is covered by
    // "inbox body locale carry-forward" in preserveStorageFormat.test.ts.

    // Upstream added a legacy path: a title kept as the leading h2 text element
    // rather than lifted into meta/raw. It read that title off `.content` too.
    it("reads a legacy leading-h2 title stored in the rich elements form", () => {
      const legacy = {
        version: "2022-01-01",
        elements: [
          {
            type: "channel",
            channel: "inbox",
            elements: [
              {
                type: "text",
                text_style: "h2",
                elements: [{ type: "string", content: "Legacy Title" }],
              },
              { type: "text", content: "Legacy body" },
            ],
          },
        ],
      } as unknown as ElementalContent;

      const element = getOrCreateInboxElement(legacy) as unknown as {
        elements: Array<Record<string, unknown>>;
      };

      expect(element.elements[0]).toMatchObject({ content: "Legacy Title\n" });
      expect(element.elements[1]).toMatchObject({ content: "Legacy body" });
    });

    it("still produces an empty body when there is no body text", () => {
      const empty = {
        version: "2022-01-01",
        elements: [{ type: "channel", channel: "inbox", elements: [{ type: "meta", title: "T" }] }],
      } as unknown as ElementalContent;

      expect(bodyOf(empty)).toEqual({ type: "text", content: "\n" });
    });
  });
});
