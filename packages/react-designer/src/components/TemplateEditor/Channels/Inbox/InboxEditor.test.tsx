import { describe, it, expect, vi, beforeEach, afterEach, type Mock } from "vitest";
import { render, screen } from "@testing-library/react";
import { EditorProvider, useCurrentEditor } from "@tiptap/react";
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import { InboxEditor, type InboxEditorProps } from "./InboxEditor";
import { InboxEditorContent, InboxConfig } from "./Inbox";
import { BubbleTextMenu } from "@/components/ui/TextMenu/BubbleTextMenu";
import { convertElementalToTiptap, convertTiptapToElemental, updateElemental } from "@/lib/utils";
import type { TiptapDoc } from "@/types";
import type { AnyExtension } from "@tiptap/react";

// Mock external dependencies
const mockEditor = {
  storage: {
    variable: {
      variableViewMode: "show-variables",
    },
  },
  state: {
    tr: {
      setMeta: vi.fn().mockReturnThis(),
    },
  },
  view: {
    dispatch: vi.fn(),
  },
};

vi.mock("@tiptap/react", () => ({
  EditorProvider: vi.fn(
    ({
      children,
      editorContainerProps,
      _content,
      _extensions,
      editable,
      autofocus,
      _onUpdate,
      _immediatelyRender,
      // Extract only DOM-safe props
      ...domProps
    }) => {
      // Filter out any potential non-DOM props that might cause warnings
      const safeProps = Object.keys(domProps).reduce(
        (acc, key) => {
          // Only include standard HTML attributes or data-* attributes
          if (
            key.startsWith("data-") ||
            key.startsWith("aria-") ||
            ["id", "className", "style"].includes(key)
          ) {
            acc[key] = domProps[key];
          }
          return acc;
        },
        {} as Record<string, unknown>
      );

      return (
        <div
          data-testid="editor-provider"
          data-editable={editable}
          data-autofocus={autofocus}
          {...safeProps}
        >
          <div {...editorContainerProps}>{children}</div>
        </div>
      );
    }
  ),
  useCurrentEditor: vi.fn(() => ({ editor: mockEditor })),
}));

vi.mock("jotai", async () => {
  const actual = await vi.importActual<Record<string, unknown>>("jotai");
  return {
    ...actual,
    useAtom: vi.fn(),
    useAtomValue: vi.fn(),
    useSetAtom: vi.fn(),
  };
});

vi.mock("@/lib/utils", () => ({
  cn: vi.fn((...classes) => classes.filter(Boolean).join(" ")),
  convertElementalToTiptap: vi.fn(),
  convertTiptapToElemental: vi.fn(),
  updateElemental: vi.fn(),
}));

vi.mock("@/components/ui/TextMenu/BubbleTextMenu", () => ({
  BubbleTextMenu: vi.fn(({ config }) => (
    <div data-testid="bubble-text-menu" data-config={JSON.stringify(config)}>
      BubbleTextMenu
    </div>
  )),
}));

vi.mock("../../ReadOnlyEditorContent", () => ({
  ReadOnlyEditorContent: vi.fn(() => (
    <div data-testid="readonly-editor-content">ReadOnlyEditorContent</div>
  )),
}));

vi.mock("./Inbox", () => ({
  InboxEditorContent: vi.fn(() => <div data-testid="inbox-editor-content">InboxEditorContent</div>),
  InboxConfig: {
    contentType: { state: "hidden" },
    bold: { state: "hidden" },
    italic: { state: "hidden" },
    variable: { state: "enabled" },
  },
  defaultInboxContent: [],
}));

vi.mock("../../../ui-kit/Icon", async () => {
  const actual = await vi.importActual<Record<string, unknown>>("../../../ui-kit/Icon");
  return {
    ...actual,
    InboxIcon: vi.fn(() => <div data-testid="inbox-icon">InboxIcon</div>),
    InboxTrayIcon: vi.fn(() => <div data-testid="inbox-tray-icon">InboxTrayIcon</div>),
    HamburgerMenuIcon: vi.fn(() => <div data-testid="hamburger-menu-icon">HamburgerMenuIcon</div>),
    ExpandIcon: vi.fn(() => <div data-testid="expand-icon">ExpandIcon</div>),
    MoreMenuIcon: vi.fn(() => <div data-testid="more-menu-icon">MoreMenuIcon</div>),
  };
});

// Mock editor instance
interface MockEditor {
  commands: {
    blur: () => void;
    setContent: (content: unknown) => void;
  };
  getJSON: () => Record<string, unknown>;
  isFocused: boolean;
  isDestroyed: boolean;
}

const mockEditorInstance: MockEditor = {
  commands: {
    blur: vi.fn(),
    setContent: vi.fn(),
  },
  getJSON: vi.fn(() => ({ type: "doc", content: [] })),
  isFocused: false,
  isDestroyed: false,
};

// Test data
const mockContent: TiptapDoc = {
  type: "doc",
  content: [
    {
      type: "paragraph",
      content: [{ type: "text", text: "Hello world" }],
    },
  ],
};

const mockExtensions = [
  {
    name: "testExtension",
    type: "extension",
  },
] as AnyExtension[];

const defaultProps: InboxEditorProps = {
  content: mockContent,
  extensions: mockExtensions,
  editable: true,
  autofocus: true,
  onUpdate: vi.fn(),
};

describe("InboxEditor Component", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    // Mock useCurrentEditor
    (useCurrentEditor as Mock).mockReturnValue({ editor: mockEditorInstance });

    // Mock Jotai hooks
    (useAtomValue as Mock).mockReturnValue(false);
    (useAtom as Mock).mockReturnValue([null, vi.fn()]);
    (useSetAtom as Mock).mockReturnValue(vi.fn());

    // Mock conversion utilities
    (convertElementalToTiptap as Mock).mockReturnValue(mockContent);
    (convertTiptapToElemental as Mock).mockReturnValue([]);
    (updateElemental as Mock).mockReturnValue({ version: "2022-01-01", elements: [] });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("Component Rendering", () => {
    it("should render with default props", () => {
      const { container } = render(<InboxEditor {...defaultProps} />);

      // Check main container with proper styling
      const mainContainer = container.firstChild as HTMLElement;
      expect(mainContainer).toHaveClass(
        "courier-py-2",
        "courier-border",
        "courier-w-[360px]",
        "courier-h-[500px]",
        "courier-rounded-[40px]",
        "courier-bg-background"
      );

      // Verify EditorProvider is rendered
      expect(screen.getByTestId("editor-provider")).toBeInTheDocument();
    });

    it("should render header with icons and title", () => {
      render(<InboxEditor {...defaultProps} />);

      // Check inbox icon and title
      expect(screen.getByTestId("inbox-icon")).toBeInTheDocument();
      expect(screen.getByText("In-App")).toBeInTheDocument();

      // Check menu icons
      // The preview header carries the overflow menu alone. The filter and expand controls the
      // real Inbox header offers do nothing here, and a control that cannot be operated reads as
      // broken rather than as a preview.
      expect(screen.queryByTestId("hamburger-menu-icon")).not.toBeInTheDocument();
      expect(screen.queryByTestId("expand-icon")).not.toBeInTheDocument();
      expect(screen.getByTestId("more-menu-icon")).toBeInTheDocument();
    });

    it("should render EditorProvider with correct props", () => {
      const onUpdate = vi.fn();
      const customProps: InboxEditorProps = {
        ...defaultProps,
        content: mockContent,
        extensions: mockExtensions,
        editable: false,
        autofocus: false,
        onUpdate,
      };

      render(<InboxEditor {...customProps} />);

      expect(EditorProvider).toHaveBeenCalledWith(
        expect.objectContaining({
          content: mockContent,
          extensions: mockExtensions,
          editable: false,
          autofocus: false,
          onUpdate,
          immediatelyRender: false,
          editorContainerProps: {
            className: "courier-inbox-editor",
          },
        }),
        {}
      );
    });

    it("should render InboxEditorContent component", () => {
      render(<InboxEditor {...defaultProps} />);

      expect(screen.getByTestId("inbox-editor-content")).toBeInTheDocument();
      expect(InboxEditorContent).toHaveBeenCalled();
    });

    it("should render BubbleTextMenu with InboxConfig", () => {
      render(<InboxEditor {...defaultProps} />);

      const bubbleMenu = screen.getByTestId("bubble-text-menu");
      expect(bubbleMenu).toBeInTheDocument();
      expect(BubbleTextMenu).toHaveBeenCalledWith(
        expect.objectContaining({
          config: InboxConfig,
        }),
        {}
      );
    });
  });

  describe("Props Handling", () => {
    it("should handle editable prop correctly", () => {
      const { rerender } = render(<InboxEditor {...defaultProps} editable={true} />);

      expect(EditorProvider).toHaveBeenCalledWith(expect.objectContaining({ editable: true }), {});

      rerender(<InboxEditor {...defaultProps} editable={false} />);

      expect(EditorProvider).toHaveBeenCalledWith(expect.objectContaining({ editable: false }), {});
    });

    it("should handle autofocus prop correctly", () => {
      const { rerender } = render(<InboxEditor {...defaultProps} autofocus={true} />);

      expect(EditorProvider).toHaveBeenCalledWith(expect.objectContaining({ autofocus: true }), {});

      rerender(<InboxEditor {...defaultProps} autofocus={false} />);

      expect(EditorProvider).toHaveBeenCalledWith(
        expect.objectContaining({ autofocus: false }),
        {}
      );
    });

    it("should forward onUpdate callback", () => {
      const onUpdate = vi.fn();
      render(<InboxEditor {...defaultProps} onUpdate={onUpdate} />);

      expect(EditorProvider).toHaveBeenCalledWith(expect.objectContaining({ onUpdate }), {});
    });

    it("should handle different content structures", () => {
      const customContent: TiptapDoc = {
        type: "doc",
        content: [
          {
            type: "heading",
            attrs: { level: 1 },
            content: [{ type: "text", text: "Custom Title" }],
          },
          {
            type: "paragraph",
            content: [{ type: "text", text: "Custom content" }],
          },
        ],
      };

      render(<InboxEditor {...defaultProps} content={customContent} />);

      expect(EditorProvider).toHaveBeenCalledWith(
        expect.objectContaining({ content: customContent }),
        {}
      );
    });

    it("should handle custom extensions", () => {
      const customExtensions = [
        { name: "customExt1", type: "extension" },
        { name: "customExt2", type: "mark" },
      ] as AnyExtension[];

      render(<InboxEditor {...defaultProps} extensions={customExtensions} />);

      expect(EditorProvider).toHaveBeenCalledWith(
        expect.objectContaining({ extensions: customExtensions }),
        {}
      );
    });
  });

  describe("Styling and Layout", () => {
    it("should apply correct container dimensions", () => {
      const { container } = render(<InboxEditor {...defaultProps} />);

      const mainContainer = container.firstChild as HTMLElement;
      expect(mainContainer).toHaveClass("courier-w-[360px]", "courier-h-[500px]");
    });

    it("should apply correct styling classes", () => {
      const { container } = render(<InboxEditor {...defaultProps} />);

      const mainContainer = container.firstChild as HTMLElement;
      expect(mainContainer).toHaveClass(
        "courier-py-2",
        "courier-border",
        "courier-rounded-[40px]",
        "courier-bg-background"
      );
    });

    it("should render inbox UI elements correctly", () => {
      render(<InboxEditor {...defaultProps} />);

      // Verify that all UI elements are rendered
      expect(screen.getByTestId("inbox-icon")).toBeInTheDocument();
      expect(screen.getByText("In-App")).toBeInTheDocument();
      // The preview header carries the overflow menu alone. The filter and expand controls the
      // real Inbox header offers do nothing here, and a control that cannot be operated reads as
      // broken rather than as a preview.
      expect(screen.queryByTestId("hamburger-menu-icon")).not.toBeInTheDocument();
      expect(screen.queryByTestId("expand-icon")).not.toBeInTheDocument();
      expect(screen.getByTestId("more-menu-icon")).toBeInTheDocument();
      expect(screen.getByTestId("editor-provider")).toBeInTheDocument();
    });

    it("should properly layout header elements", () => {
      const { container } = render(<InboxEditor {...defaultProps} />);

      // Check header container structure - it's the first child div inside the main container
      const mainContainer = container.firstChild as HTMLElement;
      const headerContainer = mainContainer.children[0] as HTMLElement;
      expect(headerContainer).toHaveClass(
        "courier-my-3",
        "courier-mx-5",
        "courier-flex",
        "courier-items-center",
        "courier-gap-2",
        "courier-justify-between"
      );
    });

    it("should apply editor container class name", () => {
      render(<InboxEditor {...defaultProps} />);

      expect(EditorProvider).toHaveBeenCalledWith(
        expect.objectContaining({
          editorContainerProps: {
            className: "courier-inbox-editor",
          },
        }),
        {}
      );
    });
  });

  describe("Component Integration", () => {
    it("should integrate with InboxEditorContent", () => {
      render(<InboxEditor {...defaultProps} />);

      // InboxEditorContent should be rendered within EditorProvider
      expect(InboxEditorContent).toHaveBeenCalled();
      expect(screen.getByTestId("inbox-editor-content")).toBeInTheDocument();
    });

    it("should integrate with BubbleTextMenu using InboxConfig", () => {
      render(<InboxEditor {...defaultProps} />);

      expect(BubbleTextMenu).toHaveBeenCalledWith(
        expect.objectContaining({
          config: InboxConfig,
        }),
        {}
      );

      // Verify the config structure
      const expectedConfig = {
        contentType: { state: "hidden" },
        bold: { state: "hidden" },
        italic: { state: "hidden" },
        variable: { state: "enabled" },
      };

      expect(BubbleTextMenu).toHaveBeenCalledWith(
        expect.objectContaining({
          config: expect.objectContaining(expectedConfig),
        }),
        {}
      );
    });

    it("should render children in correct order within EditorProvider", () => {
      render(<InboxEditor {...defaultProps} />);

      const editorProvider = screen.getByTestId("editor-provider");
      const inboxContent = screen.getByTestId("inbox-editor-content");
      const bubbleMenu = screen.getByTestId("bubble-text-menu");

      // Both components should be children of EditorProvider
      expect(editorProvider).toContainElement(inboxContent);
      expect(editorProvider).toContainElement(bubbleMenu);
    });
  });

  describe("Editor Configuration", () => {
    it("should set immediatelyRender to false", () => {
      render(<InboxEditor {...defaultProps} />);

      expect(EditorProvider).toHaveBeenCalledWith(
        expect.objectContaining({ immediatelyRender: false }),
        {}
      );
    });

    it("should handle empty content gracefully", () => {
      const emptyContent: TiptapDoc = {
        type: "doc",
        content: [],
      };

      render(<InboxEditor {...defaultProps} content={emptyContent} />);

      expect(EditorProvider).toHaveBeenCalledWith(
        expect.objectContaining({ content: emptyContent }),
        {}
      );
    });

    it("should handle empty extensions array", () => {
      render(<InboxEditor {...defaultProps} extensions={[]} />);

      expect(EditorProvider).toHaveBeenCalledWith(expect.objectContaining({ extensions: [] }), {});
    });
  });

  describe("TypeScript Interface Compliance", () => {
    it("should accept all required InboxRenderProps", () => {
      const completeProps: InboxEditorProps = {
        content: mockContent,
        extensions: mockExtensions,
        editable: true,
        autofocus: false,
        onUpdate: vi.fn(),
      };

      expect(() => {
        render(<InboxEditor {...completeProps} />);
      }).not.toThrow();
    });

    it("should work with minimal props", () => {
      const minimalProps: InboxEditorProps = {
        content: { type: "doc", content: [] },
        extensions: [],
        editable: false,
        autofocus: false,
        onUpdate: vi.fn(),
      };

      expect(() => {
        render(<InboxEditor {...minimalProps} />);
      }).not.toThrow();
    });
  });

  describe("Performance and Memoization", () => {
    it("should not re-render unnecessarily with same props", () => {
      const { rerender } = render(<InboxEditor {...defaultProps} />);

      const initialCallCount = (EditorProvider as Mock).mock.calls.length;

      // Rerender with same props
      rerender(<InboxEditor {...defaultProps} />);

      // Should have been called again (React doesn't memo by default)
      expect((EditorProvider as Mock).mock.calls.length).toBeGreaterThan(initialCallCount);
    });

    it("should handle prop changes correctly", () => {
      const { rerender } = render(<InboxEditor {...defaultProps} />);

      const newOnUpdate = vi.fn();
      rerender(<InboxEditor {...defaultProps} onUpdate={newOnUpdate} />);

      expect(EditorProvider).toHaveBeenLastCalledWith(
        expect.objectContaining({ onUpdate: newOnUpdate }),
        {}
      );
    });
  });

  describe("Read-Only Mode", () => {
    it("should render ReadOnlyEditorContent when readOnly is true", () => {
      render(<InboxEditor {...defaultProps} readOnly={true} />);

      expect(screen.getByTestId("readonly-editor-content")).toBeInTheDocument();
      expect(screen.queryByTestId("bubble-text-menu")).not.toBeInTheDocument();
      expect(screen.queryByTestId("inbox-editor-content")).not.toBeInTheDocument();
    });

    it("should render InboxEditorContent and BubbleTextMenu when readOnly is false", () => {
      render(<InboxEditor {...defaultProps} readOnly={false} />);

      expect(screen.getByTestId("inbox-editor-content")).toBeInTheDocument();
      expect(screen.getByTestId("bubble-text-menu")).toBeInTheDocument();
      expect(screen.queryByTestId("readonly-editor-content")).not.toBeInTheDocument();
    });

    it("should default to editable mode when readOnly is not specified", () => {
      render(<InboxEditor {...defaultProps} />);

      expect(screen.getByTestId("inbox-editor-content")).toBeInTheDocument();
      expect(screen.getByTestId("bubble-text-menu")).toBeInTheDocument();
      expect(screen.queryByTestId("readonly-editor-content")).not.toBeInTheDocument();
    });
  });

  describe("Large size", () => {
    it("draws the 400px Inbox panel with its own header", () => {
      const { container } = render(<InboxEditor {...defaultProps} size="large" />);

      const panel = container.querySelector(".courier-inbox-panel");
      expect(panel).toHaveClass("courier-w-[400px]", "courier-rounded-[8px]");
      expect(panel).not.toHaveClass("courier-h-[1282px]");
      // Titled as the host titles the real Inbox's feed.
      expect(screen.getByText("In-App")).toBeInTheDocument();
      expect(screen.queryByText("Inbox")).not.toBeInTheDocument();
      expect(screen.getByText("1")).toHaveClass("courier-inbox-panel-badge");
      // The live Inbox's tray icon, not the browser-window one.
      expect(screen.getByTestId("inbox-tray-icon")).toBeInTheDocument();
    });

    it("keeps only the overflow menu in its header", () => {
      render(<InboxEditor {...defaultProps} size="large" />);

      expect(screen.queryByTestId("expand-icon")).not.toBeInTheDocument();
      expect(screen.getByTestId("more-menu-icon")).toBeInTheDocument();
    });

    it("stays editable inline", () => {
      render(<InboxEditor {...defaultProps} size="large" />);

      expect(screen.getByTestId("inbox-editor-content")).toBeInTheDocument();
      expect(screen.getByTestId("bubble-text-menu")).toBeInTheDocument();
    });
  });

  describe("Host preview", () => {
    beforeEach(() => {
      (convertTiptapToElemental as Mock).mockReturnValue([
        { type: "text", content: "Order shipped\n", text_style: "h2" },
        { type: "text", content: "It arrives **Friday**." },
        { type: "action", content: "Track", href: "https://example.com/track" },
      ]);
    });

    it("hands the read-only message to renderPreview in place of the canvas", () => {
      const renderPreview = vi.fn(() => <div data-testid="host-inbox" />);
      render(<InboxEditor {...defaultProps} readOnly renderPreview={renderPreview} />);

      expect(renderPreview).toHaveBeenCalledWith({
        title: "Order shipped",
        body: "It arrives **Friday**.",
        actions: [{ content: "Track", href: "https://example.com/track" }],
      });
      expect(screen.getByTestId("host-inbox")).toBeInTheDocument();
      expect(screen.queryByTestId("editor-provider")).not.toBeInTheDocument();
      expect(screen.queryByText("In-App")).not.toBeInTheDocument();
    });

    it("draws no frame of its own around the host's Inbox", () => {
      const renderPreview = vi.fn(() => <div data-testid="host-inbox" />);
      const { container } = render(
        <InboxEditor {...defaultProps} size="large" readOnly renderPreview={renderPreview} />
      );

      const host = container.firstChild as HTMLElement;
      expect(host).toHaveClass("courier-inbox-host", "courier-w-full", "courier-justify-center");
      expect(host).toHaveAttribute("data-issue-gutter-edge");
      expect(container.querySelector(".courier-inbox-panel")).toBeNull();
      expect(host.firstChild).toBe(screen.getByTestId("host-inbox"));
    });

    it("passes each action's style so the Inbox draws the look the author picked", () => {
      (convertTiptapToElemental as Mock).mockReturnValue([
        { type: "text", content: "Invoice ready\n", text_style: "h2" },
        { type: "text", content: "Due Friday." },
        { type: "action", content: "Pay", href: "https://example.com/pay", style: "button" },
        { type: "action", content: "Later", href: "", style: "secondary" },
      ]);
      const renderPreview = vi.fn(() => <div />);
      render(<InboxEditor {...defaultProps} readOnly renderPreview={renderPreview} />);

      expect(renderPreview).toHaveBeenCalledWith(
        expect.objectContaining({
          actions: [
            { content: "Pay", href: "https://example.com/pay", style: "button" },
            { content: "Later", href: "", style: "secondary" },
          ],
        })
      );
    });

    it("keeps the editable canvas while editing", () => {
      const renderPreview = vi.fn(() => <div data-testid="host-inbox" />);
      render(<InboxEditor {...defaultProps} renderPreview={renderPreview} />);

      expect(renderPreview).not.toHaveBeenCalled();
      expect(screen.getByTestId("inbox-editor-content")).toBeInTheDocument();
    });
  });
});
