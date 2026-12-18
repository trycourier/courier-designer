import React, { forwardRef } from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { convertTiptapToElemental, convertElementalToTiptap } from "@/lib/utils";
import { ExtensionKit } from "@/components/extensions/extension-kit";

// Mock TipTap useCurrentEditor hook
const mockEditor = {
  getText: vi.fn(() => "Test MSTeams message"),
  getJSON: vi.fn(() => ({
    type: "doc",
    content: [{ type: "paragraph", content: [{ type: "text", text: "Test MSTeams message" }] }],
  })),
  commands: {
    blur: vi.fn(),
    setContent: vi.fn(),
    updateSelectionState: vi.fn(),
    removeDragPlaceholder: vi.fn(),
    setDragPlaceholder: vi.fn(),
  },
  isFocused: false,
  isDestroyed: false,
  setEditable: vi.fn(),
  on: vi.fn(),
  off: vi.fn(),
  state: {
    doc: {
      content: {
        size: 100,
      },
      childCount: 3,
      child: vi.fn((_i: number) => ({
        nodeSize: 10,
      })),
    },
  },
  view: {
    dom: {
      querySelectorAll: vi.fn(() => []),
    },
    dispatch: vi.fn(),
  },
};

vi.mock("@tiptap/react", () => ({
  useCurrentEditor: vi.fn(() => ({ editor: mockEditor })),
}));

// Mock Jotai atoms
const mockTemplateEditorContent = {
  version: "2022-01-01" as const,
  elements: [
    {
      type: "channel" as const,
      channel: "msteams" as const,
      elements: [{ type: "text" as const, content: "Hello MSTeams" }],
    },
  ],
};

let mockTemplateEditorAtom = vi.fn();
const mockSetTemplateEditorContent = vi.fn();
const mockSetSelectedNode = vi.fn();
let mockSelectedNode: any = null;

// Constant reference for visible blocks to prevent infinite re-renders
// "image" is not a Teams block, so it must be filtered out of the sidebar.
const mockVisibleBlocks = ["text", "divider", "button", "image"];

// Mock the store atoms directly
vi.mock("@/components/TemplateEditor/store", () => ({
  brandEditorAtom: "brandEditorAtom",
  templateEditorAtom: "templateEditorAtom",
  templateEditorContentAtom: "templateEditorContentAtom",
  isTemplateTransitioningAtom: "isTemplateTransitioningAtom",
  isDraggingAtom: "isDraggingAtom",
  flushFunctionsAtom: "flushFunctionsAtom",
  pendingAutoSaveAtom: "pendingAutoSaveAtom",
  blockPresetsAtom: "blockPresetsAtom",
  blockDefaultsAtom: "blockDefaultsAtom",
  visibleBlocksAtom: "visibleBlocksAtom",
  variablesEnabledAtom: "variablesEnabledAtom",
  linkTrackingEnabledAtom: "linkTrackingEnabledAtom",
  previewLocaleAtom: "previewLocaleAtom",
  variableViewModeAtom: "variableViewModeAtom",
  variableValuesAtom: "variableValuesAtom",
  sampleDataAtom: "sampleDataAtom",
  availableVariablesAtom: "availableVariablesAtom",
  isPresetReference: () => false,
  getFormUpdating: () => false,
  setFormUpdating: () => {},
}));

vi.mock("@/components/Providers/store", () => ({
  isTemplateLoadingAtom: "isTemplateLoadingAtom",
}));

vi.mock("@/components/ui/TextMenu/store", () => ({
  selectedNodeAtom: "selectedNodeAtom",
  setNodeConfigAtom: "setNodeConfigAtom",
}));

vi.mock("jotai", () => ({
  useAtom: vi.fn((atom: unknown) => {
    if (atom === "templateEditorContentAtom") {
      return [mockTemplateEditorContent, mockSetTemplateEditorContent];
    }
    if (atom === "selectedNodeAtom") {
      return [mockSelectedNode, mockSetSelectedNode];
    }
    return [null, vi.fn()];
  }),
  useAtomValue: vi.fn((atom: unknown) => {
    if (atom === "isTemplateLoadingAtom") {
      return false;
    }
    if (atom === "templateEditorAtom") {
      return mockEditor;
    }
    if (atom === "templateEditorContentAtom") {
      return mockTemplateEditorContent;
    }
    if (atom === "isTemplateTransitioningAtom") {
      return false;
    }
    if (atom === "selectedNodeAtom") {
      return mockSelectedNode;
    }
    if (atom === "isDraggingAtom") {
      return false;
    }
    if (atom === "visibleBlocksAtom") {
      return mockVisibleBlocks;
    }
    return null;
  }),
  useSetAtom: vi.fn((atom: unknown) => {
    if (atom === "templateEditorAtom") {
      return mockTemplateEditorAtom;
    }
    if (atom === "selectedNodeAtom") {
      return mockSetSelectedNode;
    }
    return vi.fn();
  }),
  createStore: vi.fn(() => ({})),
  atom: vi.fn(() => ({})),
}));

// Mock extension kit
vi.mock("@/components/extensions/extension-kit", () => ({
  ExtensionKit: vi.fn(() => [
    {
      name: "testExtension",
      type: "extension",
    },
  ]),
}));

// Get reference to mocked ExtensionKit
const mockExtensionKit = vi.mocked(ExtensionKit);

// Mock conversion utilities
const mockElementalData = [{ type: "text", content: "Converted content" }];
const mockTiptapData = {
  type: "doc",
  content: [{ type: "paragraph", content: [{ type: "text", text: "TipTap content" }] }],
};

vi.mock("@/lib/utils", () => ({
  isSameContent: (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b),
  convertTiptapToElemental: vi.fn(() => mockElementalData),
  convertElementalToTiptap: vi.fn(() => mockTiptapData),
  updateElemental: vi.fn((content, update) => ({
    ...content,
    elements: content.elements.map((el: unknown) =>
      el && typeof el === "object" && "channel" in el && el.channel === update.channel
        ? { ...el, elements: update.elements }
        : el
    ),
  })),
  cn: vi.fn((...classes) => classes.filter(Boolean).join(" ")),
}));

// Mock MainLayout
vi.mock("../../../ui/MainLayout", () => ({
  MainLayout: forwardRef<
    HTMLDivElement,
    {
      theme?: unknown;
      isLoading?: boolean;
      Header?: React.ReactNode;
      children?: React.ReactNode;
    }
  >(({ theme, isLoading, Header, children }, ref) => (
    <div
      ref={ref}
      data-testid="main-layout"
      data-theme={theme ? "custom" : "default"}
      data-loading={isLoading}
    >
      {Header && <div data-testid="header">{Header}</div>}
      <div data-testid="content">{children}</div>
    </div>
  )),
}));

// Mock Channels component
vi.mock("../Channels", () => ({
  Channels: ({
    hidePublish,
    channels: _channels,
    routing: _routing,
  }: {
    hidePublish?: boolean;
    channels?: unknown[];
    routing: unknown;
  }) => (
    <div data-testid="channels" data-hide-publish={hidePublish}>
      Channels Component
    </div>
  ),
}));

// Mock DndKit
vi.mock("@dnd-kit/core", () => ({
  DndContext: ({
    children,
  }: {
    children: React.ReactNode;
    sensors?: unknown;
    collisionDetection?: unknown;
    measuring?: unknown;
    onDragStart?: unknown;
    onDragMove?: unknown;
    onDragEnd?: unknown;
    onDragCancel?: unknown;
  }) => <div data-testid="dnd-context">{children}</div>,
  DragOverlay: ({ children }: { children: React.ReactNode; dropAnimation?: unknown }) => (
    <div data-testid="drag-overlay">{children}</div>
  ),
  useSensor: vi.fn((sensor) => sensor),
  useSensors: vi.fn((...sensors) => sensors),
  MouseSensor: vi.fn(),
  TouchSensor: vi.fn(),
  KeyboardSensor: vi.fn(),
  closestCenter: vi.fn(() => []),
  pointerWithin: vi.fn(() => []),
  rectIntersection: vi.fn(() => []),
  getFirstCollision: vi.fn(() => null),
  MeasuringStrategy: {
    Always: "always",
  },
}));

vi.mock("@dnd-kit/sortable", () => ({
  arrayMove: vi.fn((arr, from, to) => {
    const newArr = [...arr];
    const [item] = newArr.splice(from, 1);
    newArr.splice(to, 0, item);
    return newArr;
  }),
}));

// Mock Block components
vi.mock("@/components/ui/Blocks/TextBlock", () => ({
  TextBlock: ({ draggable }: { draggable?: boolean }) => (
    <div data-testid="text-block" data-draggable={draggable}>
      Text Block
    </div>
  ),
}));

vi.mock("@/components/ui/Blocks/DividerBlock", () => ({
  DividerBlock: ({ draggable }: { draggable?: boolean }) => (
    <div data-testid="divider-block" data-draggable={draggable}>
      Divider Block
    </div>
  ),
}));

vi.mock("@/components/ui/Blocks/ButtonBlock", () => ({
  ButtonBlock: ({ draggable }: { draggable?: boolean }) => (
    <div data-testid="button-block" data-draggable={draggable}>
      Button Block
    </div>
  ),
}));

// Mock utils
vi.mock("@/components/utils", () => ({
  createOrDuplicateNode: vi.fn(),
  coordinateGetter: vi.fn(),
}));

// Import component after mocks
import { MSTeams, defaultMSTeamsContent, getTextMenuConfigForMSTeamsNode } from "./MSTeams";
import type { MSTeamsProps, MSTeamsRenderProps } from "./MSTeams";

// Test data
const mockRouting = { method: "single" as const, channels: ["msteams"] };
const mockChannels: ("email" | "sms" | "push" | "inbox" | "msteams")[] = ["msteams"];
const mockVariables = { userName: "John", userEmail: "john@example.com" };

const defaultProps: MSTeamsProps = {
  routing: mockRouting,
  readOnly: false,
  variables: mockVariables,
  channels: mockChannels,
  hidePublish: false,
};

describe("MSTeams Component", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    mockTemplateEditorAtom = vi.fn();
    mockSelectedNode = null;
    mockEditor.isFocused = false;
    mockEditor.isDestroyed = false;
    // Provide requestAnimationFrame for the test environment
    if (!globalThis.requestAnimationFrame) {
      globalThis.requestAnimationFrame = (cb: FrameRequestCallback) =>
        setTimeout(cb, 0) as unknown as number;
      globalThis.cancelAnimationFrame = (id: number) => clearTimeout(id);
    }
  });

  afterEach(() => {
    vi.runOnlyPendingTimers();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  describe("Default Content & Configuration", () => {
    it("should export defaultMSTeamsContent with correct structure", () => {
      expect(defaultMSTeamsContent).toEqual([{ type: "text", content: "\n" }]);
    });

    it("should generate text menu config with formatting enabled when text is selected", () => {
      const configWithSelection = getTextMenuConfigForMSTeamsNode("paragraph", true);
      expect(configWithSelection.bold?.state).toBe("enabled");
      expect(configWithSelection.italic?.state).toBe("enabled");
      expect(configWithSelection.underline?.state).toBe("hidden");
      expect(configWithSelection.strike?.state).toBe("hidden");
      expect(configWithSelection.link?.state).toBe("enabled");
      expect(configWithSelection.variable?.state).toBe("enabled");
      expect(configWithSelection.alignLeft?.state).toBe("hidden");
      expect(configWithSelection.alignCenter?.state).toBe("hidden");
    });

    it("should generate text menu config with formatting hidden when no text is selected", () => {
      const configWithoutSelection = getTextMenuConfigForMSTeamsNode("paragraph", false);
      expect(configWithoutSelection.bold?.state).toBe("hidden");
      expect(configWithoutSelection.italic?.state).toBe("hidden");
      expect(configWithoutSelection.underline?.state).toBe("hidden");
      expect(configWithoutSelection.strike?.state).toBe("hidden");
      expect(configWithoutSelection.link?.state).toBe("hidden");
      expect(configWithoutSelection.quote?.state).toBe("enabled");
      expect(configWithoutSelection.variable?.state).toBe("enabled");
      expect(configWithoutSelection.alignLeft?.state).toBe("hidden");
      expect(configWithoutSelection.alignCenter?.state).toBe("hidden");
    });

    it("should disable quote and headings in an Adaptive card, which can't show them", () => {
      const card = getTextMenuConfigForMSTeamsNode("paragraph", false, "adaptive_card");
      expect(card.quote?.state).toBe("disabled");
      expect(card.quote?.reason).toMatch(/in the Teams channel settings/);
      expect(card.contentType?.state).toBe("disabled");

      const text = getTextMenuConfigForMSTeamsNode("paragraph", false, "text");
      expect(text.quote?.state).toBe("enabled");
      expect(text.contentType?.state).toBe("enabled");
    });

    it("should hide label formatting for buttons, since an Adaptive Card action title is plain text", () => {
      const buttonConfig = getTextMenuConfigForMSTeamsNode("button", true);
      expect(buttonConfig.bold?.state).toBe("hidden");
      expect(buttonConfig.italic?.state).toBe("hidden");
      expect(buttonConfig.underline?.state).toBe("hidden");
      expect(buttonConfig.strike?.state).toBe("hidden");
    });
  });

  describe("Buttons", () => {
    it("should offer the Button block in the sidebar", () => {
      const mockRender = vi.fn(() => <div>MSTeams Editor</div>);
      render(<MSTeams {...defaultProps} render={mockRender} />);

      const sidebar = (mockRender.mock.calls[0] as unknown as [MSTeamsRenderProps])[0].items
        .Sidebar;
      expect(sidebar).toContain("button");
      expect(sidebar).not.toContain("image");
    });

    it("should configure paste handling, which the format then narrows", () => {
      const mockRender = vi.fn(() => <div>MSTeams Editor</div>);
      render(<MSTeams {...defaultProps} render={mockRender} />);

      const { extensions } = (mockRender.mock.calls[0] as unknown as [MSTeamsRenderProps])[0];
      const paste = extensions.find((e) => e.name === "messagingChannelPaste");
      expect(paste).toBeDefined();
      expect(paste?.options.blockedNodeTypes ?? []).not.toContain("button");
    });
  });

  describe("Component Rendering", () => {
    it("should render with header and custom render function", () => {
      const headerRenderer = vi.fn(() => <div data-testid="custom-header">Custom Header</div>);
      const customRender = vi.fn(() => (
        <div data-testid="custom-render">Custom MSTeams Editor</div>
      ));

      render(<MSTeams {...defaultProps} headerRenderer={headerRenderer} render={customRender} />);

      expect(screen.getByTestId("custom-header")).toBeInTheDocument();
      expect(headerRenderer).toHaveBeenCalledWith(
        expect.objectContaining({
          routing: mockRouting,
          hidePublish: false,
        })
      );
      expect(screen.getByTestId("custom-render")).toBeInTheDocument();
      expect(customRender).toHaveBeenCalledWith(
        expect.objectContaining({
          editable: true,
          autofocus: true,
          items: expect.objectContaining({
            Sidebar: ["text", "divider", "button", "jsonnet"],
          }),
        })
      );
    });

    it("should render with drag and drop support", () => {
      render(<MSTeams {...defaultProps} />);

      // With pragmatic-drag-and-drop, drag handlers are set up via useEffect
      // Just verify the component renders correctly
      expect(screen.getByTestId("main-layout")).toBeInTheDocument();
    });
  });

  describe("Component Props", () => {
    it("should handle readOnly prop", () => {
      const mockRender = vi.fn(() => <div>MSTeams Editor</div>);
      render(<MSTeams {...defaultProps} readOnly={true} render={mockRender} />);

      expect(mockRender).toHaveBeenCalledWith(
        expect.objectContaining({
          editable: false,
          autofocus: false,
        })
      );
    });

    it("passes autofocus false to render when the host turns autofocus off", () => {
      const mockRender = vi.fn(() => <div>Editor</div>);
      render(<MSTeams {...defaultProps} autofocus={false} render={mockRender} />);

      expect(mockRender).toHaveBeenCalledWith(
        expect.objectContaining({
          editable: true,
          autofocus: false,
        })
      );
    });

    it("should handle variables prop", () => {
      const customVariables = { customVar: "value" };
      render(<MSTeams {...defaultProps} variables={customVariables} />);

      // Just verify ExtensionKit was called
      const callArgs = mockExtensionKit.mock.calls[0]?.[0];
      expect(callArgs).toBeDefined();
      expect(callArgs?.setSelectedNode).toBeDefined();
    });

    it("should handle all supported props", () => {
      render(
        <MSTeams
          {...defaultProps}
          hidePublish={true}
          theme="dark"
          channels={["email", "msteams"]}
        />
      );

      expect(screen.getByTestId("channels")).toHaveAttribute("data-hide-publish", "true");
      expect(screen.getByTestId("main-layout")).toHaveAttribute("data-theme", "custom");
    });
  });

  describe("Content Management", () => {
    it("should provide content from template editor", () => {
      const msteamsContent = {
        version: "2022-01-01" as const,
        elements: [
          {
            type: "channel" as const,
            channel: "msteams" as const,
            elements: [{ type: "text" as const, content: "Hello MSTeams" }],
          },
        ],
      };

      render(<MSTeams {...defaultProps} value={msteamsContent} />);

      expect(convertElementalToTiptap).toHaveBeenCalled();
    });

    it("should create default MSTeams element if not present", () => {
      const emptyContent = {
        version: "2022-01-01" as const,
        elements: [],
      };

      render(<MSTeams {...defaultProps} value={emptyContent} />);

      expect(convertElementalToTiptap).toHaveBeenCalledWith(
        expect.objectContaining({
          elements: expect.arrayContaining([
            expect.objectContaining({
              type: "channel",
              channel: "msteams",
            }),
          ]),
        }),
        expect.any(Object)
      );
    });

    it("should handle onUpdate with content changes", () => {
      const mockRender = vi.fn(({ onUpdate }) => {
        if (onUpdate) onUpdate({ editor: mockEditor });
        return <div>MSTeams Editor</div>;
      });

      render(<MSTeams {...defaultProps} render={mockRender} />);

      expect(convertTiptapToElemental).toHaveBeenCalled();
    });
  });

  describe("Drag and Drop Functionality", () => {
    it("should provide items state for sidebar and editor", () => {
      const mockRender = vi.fn(() => <div>MSTeams Editor</div>);
      render(<MSTeams {...defaultProps} render={mockRender} />);

      expect(mockRender).toHaveBeenCalledWith(
        expect.objectContaining({
          items: expect.objectContaining({
            Sidebar: ["text", "divider", "button", "jsonnet"],
            Editor: expect.any(Array),
          }),
        })
      );
    });
  });

  describe("Editor Integration", () => {
    it("should provide editor reference to render function", () => {
      const mockRender = vi.fn(() => <div>MSTeams Editor</div>);
      render(<MSTeams {...defaultProps} render={mockRender} />);

      expect(mockRender).toHaveBeenCalledWith(
        expect.objectContaining({
          msteamsEditor: mockEditor,
        })
      );
    });

    it("should provide selected node to render function", () => {
      mockSelectedNode = { type: "text" } as any;
      const mockRender = vi.fn(() => <div>MSTeams Editor</div>);

      render(<MSTeams {...defaultProps} render={mockRender} />);

      expect(mockRender).toHaveBeenCalledWith(
        expect.objectContaining({
          selectedNode: mockSelectedNode,
        })
      );
    });
  });
});
