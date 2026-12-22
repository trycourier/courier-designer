import { describe, it, expect, vi, beforeEach, afterEach, type Mock } from "vitest";
import { render, screen, act, fireEvent } from "@testing-library/react";
import type {
  ElementalChannelNode,
  ElementalContent,
  ElementalNode,
} from "@/types/elemental.types";

// Radix Switch uses ResizeObserver internally
globalThis.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver;

// ---------------------------------------------------------------------------
// Mock editor – simulates TipTap editor used by the SideBar
// ---------------------------------------------------------------------------

type DescendantsCb = (
  node: { type: { name: string }; attrs: Record<string, unknown> },
  pos: number
) => boolean | void;

let editorNodes: Array<{
  type: { name: string };
  attrs: Record<string, unknown>;
  pos: number;
}> = [];
const updateListeners: Array<() => void> = [];

const mockEditor = {
  state: {
    get doc() {
      return {
        descendants: (cb: DescendantsCb) => {
          for (const n of editorNodes) {
            const result = cb(n, n.pos);
            if (result === false) break;
          }
        },
        nodeAt: (pos: number) => {
          const found = editorNodes.find((n) => n.pos === pos);
          return found ?? null;
        },
      };
    },
  },
  commands: {
    setContent: vi.fn(),
    command: vi.fn((fn: (args: { tr: { setNodeMarkup: Mock } }) => boolean) => {
      fn({ tr: { setNodeMarkup: vi.fn() } });
      return true;
    }),
  },
  chain: vi.fn(() => ({
    command: vi.fn((fn: (args: { tr: unknown; dispatch: boolean }) => boolean) => {
      fn({ tr: {}, dispatch: true });
      return {
        run: vi.fn(),
      };
    }),
  })),
  on: vi.fn((event: string, handler: () => void) => {
    if (event === "update") updateListeners.push(handler);
  }),
  off: vi.fn((event: string, handler: () => void) => {
    if (event === "update") {
      const idx = updateListeners.indexOf(handler);
      if (idx !== -1) updateListeners.splice(idx, 1);
    }
  }),
};

const fireEditorUpdate = () => {
  for (const listener of updateListeners) listener();
};

// ---------------------------------------------------------------------------
// Mock atoms – Jotai
// ---------------------------------------------------------------------------

let mockTemplateEditorContent: ElementalContent | null = null;
const mockSetTemplateEditorContent = vi.fn();
const mockSetPendingAutoSave = vi.fn();
let mockEditorAtom: typeof mockEditor | null = mockEditor;

vi.mock("@/components/TemplateEditor/store", () => ({
  templateEditorAtom: "templateEditorAtom",
  templateEditorContentAtom: "templateEditorContentAtom",
  pendingAutoSaveAtom: "pendingAutoSaveAtom",
  flushFunctionsAtom: "flushFunctionsAtom",
  variablesEnabledAtom: "variablesEnabledAtom",
  linkTrackingEnabledAtom: "linkTrackingEnabledAtom",
  setFormUpdating: vi.fn(),
  getFormUpdating: vi.fn(() => false),
}));

vi.mock("@/components/ui/VariableEditor", () => {
  const Field = ({
    value,
    onChange,
    placeholder,
  }: {
    value: string;
    onChange: (v: string) => void;
    placeholder?: string;
    showToolbar?: boolean;
  }) => (
    <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
  );
  return { VariableTextarea: Field, VariableInput: Field };
});

const mockUpdateButtonLabelAndContent = vi.fn((..._args: unknown[]) => true);

vi.mock("@/components/extensions/Button/buttonUtils", () => ({
  updateButtonLabelAndContent: (...args: unknown[]) => mockUpdateButtonLabelAndContent(...args),
}));

vi.mock("jotai", async () => {
  const actual = await vi.importActual<Record<string, unknown>>("jotai");
  return {
    ...actual,
    useAtom: vi.fn((atom: unknown) => {
      if (atom === "templateEditorContentAtom") {
        return [mockTemplateEditorContent, mockSetTemplateEditorContent];
      }
      return [null, vi.fn()];
    }),
    useAtomValue: vi.fn((atom: unknown) => {
      if (atom === "templateEditorAtom") return mockEditorAtom;
      if (atom === "templateEditorContentAtom") return mockTemplateEditorContent;
      return null;
    }),
    useSetAtom: vi.fn((atom: unknown) => {
      if (atom === "pendingAutoSaveAtom") return mockSetPendingAutoSave;
      if (atom === "flushFunctionsAtom") return vi.fn();
      return vi.fn();
    }),
  };
});

// ---------------------------------------------------------------------------
// Mock utils
// ---------------------------------------------------------------------------

const mockConvertElementalToTiptap = vi.fn((..._args: unknown[]) => ({ type: "doc", content: [] }));

vi.mock("@/lib/utils", () => ({
  convertElementalToTiptap: (...args: unknown[]) => mockConvertElementalToTiptap(...args),
  cn: vi.fn((...classes: unknown[]) => classes.filter(Boolean).join(" ")),
}));

// ---------------------------------------------------------------------------
// Mock getOrCreateInboxElement from Inbox.tsx
// ---------------------------------------------------------------------------

const mockGetOrCreateInboxElement = vi.fn((content: { elements: ElementalNode[] } | null) => {
  if (!content) return { type: "channel", channel: "inbox", elements: [] };
  const channel = content.elements.find(
    (el: ElementalNode) => el.type === "channel" && el.channel === "inbox"
  );
  if (!channel) return { type: "channel", channel: "inbox", elements: [] };
  return channel;
});

vi.mock("../Inbox", () => ({
  getOrCreateInboxElement: (...args: unknown[]) =>
    mockGetOrCreateInboxElement(...(args as [{ elements: ElementalNode[] } | null])),
}));

// ---------------------------------------------------------------------------
// Import component under test (after mocks)
// ---------------------------------------------------------------------------

import { SideBar } from "./SideBar";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const inboxContent = (actions: ElementalNode[]): ElementalContent => ({
  version: "2022-01-01",
  elements: [
    {
      type: "channel",
      channel: "inbox",
      elements: [
        { type: "text", content: "\n", text_style: "h2" },
        { type: "text", content: "\n" },
        ...actions,
      ],
    },
  ],
});

const oneButtonContent = () =>
  inboxContent([
    { type: "action", content: "Register", href: "http://example.com", align: "left" },
  ]);

const twoButtonContent = () =>
  inboxContent([
    { type: "action", content: "Register", href: "http://example.com", align: "left" },
    { type: "action", content: "Enter text", href: "http://other.com", align: "left" },
  ]);

const noButtonContent = () => inboxContent([]);

const setSingleButtonEditor = () => {
  editorNodes = [
    {
      type: { name: "inboxAction" },
      attrs: { label: "Register", link: "http://example.com" },
      pos: 0,
    },
  ];
};

const setButtonRowEditor = () => {
  editorNodes = [
    {
      type: { name: "buttonRow" },
      attrs: {
        button1Label: "Register",
        button1Link: "http://example.com",
        button1BackgroundColor: "#000",
        button1TextColor: "#fff",
        button2Label: "Enter text",
        button2Link: "http://other.com",
        button2BackgroundColor: "#000",
        button2TextColor: "#fff",
      },
      pos: 0,
    },
  ];
};

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("Inbox SideBar", () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.clearAllMocks();
    editorNodes = [];
    updateListeners.length = 0;
    mockEditorAtom = mockEditor;
    mockTemplateEditorContent = oneButtonContent();
    mockConvertElementalToTiptap.mockReturnValue({ type: "doc", content: [] });
    mockUpdateButtonLabelAndContent.mockReturnValue(true);
    setSingleButtonEditor();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  // -------------------------------------------------------------------------
  // Rendering
  // -------------------------------------------------------------------------

  describe("Rendering", () => {
    it("should render Enable button toggle", () => {
      render(<SideBar />);
      expect(screen.getByText("Enable button")).toBeInTheDocument();
    });

    it("should render Enable second button toggle", () => {
      render(<SideBar />);
      expect(screen.getByText("Enable second button")).toBeInTheDocument();
    });

    it("should label the style dropdown Button style and show the current style", async () => {
      render(<SideBar />);

      await act(async () => {
        vi.advanceTimersByTime(10);
      });

      expect(screen.queryByText("Style")).not.toBeInTheDocument();
      // The field label names the dropdown's trigger, which shows the current style.
      expect(screen.getByRole("button", { name: "Button style" })).toHaveTextContent("Primary");
    });
  });

  // -------------------------------------------------------------------------
  // Button style dropdown
  // -------------------------------------------------------------------------

  describe("Button style dropdown", () => {
    it("lists the four styles and writes the chosen one to the canvas node", async () => {
      const originalCommand = mockEditor.commands.command.getMockImplementation();
      const setNodeMarkup = vi.fn();
      mockEditor.commands.command.mockImplementation(
        (fn: (args: { tr: { setNodeMarkup: Mock } }) => boolean) => {
          fn({ tr: { setNodeMarkup } });
          return true;
        }
      );

      try {
        render(<SideBar />);

        await act(async () => {
          vi.advanceTimersByTime(10);
        });

        const trigger = screen.getByRole("button", { name: "Button style" });
        await act(async () => {
          fireEvent.keyDown(trigger, { key: "Enter" });
        });

        const items = screen.getAllByRole("menuitem").map((item) => item.textContent);
        expect(items).toEqual(["Primary", "Secondary", "Tertiary", "Link"]);

        await act(async () => {
          fireEvent.click(screen.getByRole("menuitem", { name: "Link" }));
          vi.advanceTimersByTime(600);
        });

        // "Link" maps to the same `link` value the tile picker saved — no data change.
        expect(setNodeMarkup).toHaveBeenCalledWith(
          0,
          expect.anything(),
          expect.objectContaining({ actionStyle: "link" })
        );
        expect(screen.getByRole("button", { name: "Button style" })).toHaveTextContent("Link");
      } finally {
        mockEditor.commands.command.mockImplementation(originalCommand!);
      }
    });

    it("should show Action URL field when button is enabled", async () => {
      render(<SideBar />);

      await act(async () => {
        vi.advanceTimersByTime(10);
      });

      const labels = screen.getAllByText("Action URL");
      expect(labels.length).toBeGreaterThanOrEqual(1);
    });

    it("should hide Action URL fields when buttons are disabled", () => {
      mockTemplateEditorContent = noButtonContent();
      editorNodes = [];

      render(<SideBar />);

      act(() => {
        vi.advanceTimersByTime(10);
      });

      expect(screen.queryByPlaceholderText("https://example.com")).not.toBeInTheDocument();
    });
  });

  // -------------------------------------------------------------------------
  // Bug fix: Switch toggle must trigger update (was relying on native change)
  // -------------------------------------------------------------------------

  describe("Switch toggle triggers update (Bug fix: Radix Switch + form.watch)", () => {
    it("should call setTemplateEditorContent when secondary button is toggled ON", async () => {
      mockTemplateEditorContent = oneButtonContent();
      setSingleButtonEditor();

      render(<SideBar />);

      await act(async () => {
        vi.advanceTimersByTime(10);
      });

      mockSetTemplateEditorContent.mockClear();
      mockSetPendingAutoSave.mockClear();

      const switches = screen.getAllByRole("switch");
      const secondarySwitch = switches[1];

      await act(async () => {
        fireEvent.click(secondarySwitch);
        vi.advanceTimersByTime(10);
      });

      expect(mockSetTemplateEditorContent).toHaveBeenCalled();

      const calledWith = mockSetTemplateEditorContent.mock.calls[0][0] as ElementalContent;
      const inboxChannel = calledWith.elements.find(
        (el: ElementalNode) => el.type === "channel" && el.channel === "inbox"
      ) as ElementalChannelNode | undefined;
      const actions = inboxChannel?.elements?.filter((el: ElementalNode) => el.type === "action");
      expect(actions).toHaveLength(2);
    });

    it("should call setTemplateEditorContent when secondary button is toggled OFF", async () => {
      mockTemplateEditorContent = twoButtonContent();
      setButtonRowEditor();

      render(<SideBar />);

      await act(async () => {
        vi.advanceTimersByTime(10);
      });

      mockSetTemplateEditorContent.mockClear();
      mockSetPendingAutoSave.mockClear();

      const switches = screen.getAllByRole("switch");
      const secondarySwitch = switches[1];

      await act(async () => {
        fireEvent.click(secondarySwitch);
        vi.advanceTimersByTime(10);
      });

      expect(mockSetTemplateEditorContent).toHaveBeenCalled();

      const calledWith = mockSetTemplateEditorContent.mock.calls[0][0] as ElementalContent;
      const inboxChannel = calledWith.elements.find(
        (el: ElementalNode) => el.type === "channel" && el.channel === "inbox"
      ) as ElementalChannelNode | undefined;
      const actions = inboxChannel?.elements?.filter((el: ElementalNode) => el.type === "action");
      expect(actions).toHaveLength(1);
    });

    it("should call setTemplateEditorContent when primary button is toggled OFF", async () => {
      mockTemplateEditorContent = oneButtonContent();
      setSingleButtonEditor();

      render(<SideBar />);

      await act(async () => {
        vi.advanceTimersByTime(10);
      });

      mockSetTemplateEditorContent.mockClear();

      const switches = screen.getAllByRole("switch");
      const primarySwitch = switches[0];

      await act(async () => {
        fireEvent.click(primarySwitch);
        vi.advanceTimersByTime(10);
      });

      expect(mockSetTemplateEditorContent).toHaveBeenCalled();

      const calledWith = mockSetTemplateEditorContent.mock.calls[0][0] as ElementalContent;
      const inboxChannel = calledWith.elements.find(
        (el: ElementalNode) => el.type === "channel" && el.channel === "inbox"
      ) as ElementalChannelNode | undefined;
      const actions = inboxChannel?.elements?.filter((el: ElementalNode) => el.type === "action");
      expect(actions).toHaveLength(0);
    });
  });

  // -------------------------------------------------------------------------
  // Bug fix: Editor is updated directly on structural changes
  // -------------------------------------------------------------------------

  describe("Editor updated directly on structural change (Bug fix: sidebar focus guard bypass)", () => {
    it("should call editor.commands.setContent when secondary button is toggled ON", async () => {
      mockTemplateEditorContent = oneButtonContent();
      setSingleButtonEditor();

      render(<SideBar />);

      await act(async () => {
        vi.advanceTimersByTime(10);
      });

      mockEditor.commands.setContent.mockClear();

      const switches = screen.getAllByRole("switch");
      const secondarySwitch = switches[1];

      await act(async () => {
        fireEvent.click(secondarySwitch);
        vi.advanceTimersByTime(10);
      });

      expect(mockEditor.commands.setContent).toHaveBeenCalled();
      expect(mockConvertElementalToTiptap).toHaveBeenCalledWith(
        expect.objectContaining({
          version: "2022-01-01",
          elements: expect.arrayContaining([
            expect.objectContaining({ type: "channel", channel: "inbox" }),
          ]),
        }),
        { channel: "inbox" }
      );
    });

    it("should call editor.commands.setContent when primary button is toggled OFF", async () => {
      mockTemplateEditorContent = oneButtonContent();
      setSingleButtonEditor();

      render(<SideBar />);

      await act(async () => {
        vi.advanceTimersByTime(10);
      });

      mockEditor.commands.setContent.mockClear();

      const switches = screen.getAllByRole("switch");
      const primarySwitch = switches[0];

      await act(async () => {
        fireEvent.click(primarySwitch);
        vi.advanceTimersByTime(10);
      });

      expect(mockEditor.commands.setContent).toHaveBeenCalled();
    });
  });

  // -------------------------------------------------------------------------
  // Bug fix: Heading preserved through getOrCreateInboxElement normalization
  // -------------------------------------------------------------------------

  describe("Heading preserved on structural changes (Bug fix: meta normalization)", () => {
    it("should call getOrCreateInboxElement before convertElementalToTiptap", async () => {
      mockTemplateEditorContent = oneButtonContent();
      setSingleButtonEditor();

      render(<SideBar />);

      await act(async () => {
        vi.advanceTimersByTime(10);
      });

      mockGetOrCreateInboxElement.mockClear();
      mockConvertElementalToTiptap.mockClear();

      const switches = screen.getAllByRole("switch");

      await act(async () => {
        fireEvent.click(switches[1]);
        vi.advanceTimersByTime(10);
      });

      expect(mockGetOrCreateInboxElement).toHaveBeenCalled();

      const normalizeCallOrder = mockGetOrCreateInboxElement.mock.invocationCallOrder[0];
      const convertCallOrder = mockConvertElementalToTiptap.mock.invocationCallOrder[0];
      expect(normalizeCallOrder).toBeLessThan(convertCallOrder);
    });

    it("should pass full newContent to getOrCreateInboxElement for proper title extraction", async () => {
      mockTemplateEditorContent = oneButtonContent();
      setSingleButtonEditor();

      render(<SideBar />);

      await act(async () => {
        vi.advanceTimersByTime(10);
      });

      mockGetOrCreateInboxElement.mockClear();

      const switches = screen.getAllByRole("switch");

      await act(async () => {
        fireEvent.click(switches[1]);
        vi.advanceTimersByTime(10);
      });

      const calledWith = mockGetOrCreateInboxElement.mock
        .calls[0][0] as unknown as ElementalContent;
      expect(calledWith).toHaveProperty("elements");
      const inboxChannel = calledWith.elements.find(
        (el: ElementalNode) => el.type === "channel" && el.channel === "inbox"
      ) as ElementalChannelNode | undefined;
      expect(inboxChannel).toBeDefined();
    });
  });

  // -------------------------------------------------------------------------
  // Bug fix: URL changes must NOT toggle off the secondary button
  // -------------------------------------------------------------------------

  describe("URL change does not affect secondary button toggle (Bug fix)", () => {
    it("should not disable secondary button when primary URL is changed", async () => {
      mockTemplateEditorContent = twoButtonContent();
      setButtonRowEditor();

      render(<SideBar />);

      await act(async () => {
        vi.advanceTimersByTime(10);
      });

      const enableSecondarySwitch = screen.getAllByRole("switch")[1];
      expect(enableSecondarySwitch).toHaveAttribute("data-state", "checked");

      const urlInputs = screen.getAllByPlaceholderText("https://example.com");
      const primaryUrlInput = urlInputs[0];

      await act(async () => {
        fireEvent.change(primaryUrlInput, { target: { value: "http://google.com/" } });
        vi.advanceTimersByTime(600);
      });

      expect(enableSecondarySwitch).toHaveAttribute("data-state", "checked");
    });
  });

  // -------------------------------------------------------------------------
  // syncFromEditor – form syncs from editor state
  // -------------------------------------------------------------------------

  describe("syncFromEditor", () => {
    it("should sync form when editor has a buttonRow node", () => {
      setButtonRowEditor();
      render(<SideBar />);

      act(() => {
        vi.advanceTimersByTime(10);
      });

      const switches = screen.getAllByRole("switch");
      expect(switches[0]).toHaveAttribute("data-state", "checked");
      expect(switches[1]).toHaveAttribute("data-state", "checked");
    });

    it("should sync form when editor has a single button node", () => {
      setSingleButtonEditor();
      render(<SideBar />);

      act(() => {
        vi.advanceTimersByTime(10);
      });

      const switches = screen.getAllByRole("switch");
      expect(switches[0]).toHaveAttribute("data-state", "checked");
      expect(switches[1]).toHaveAttribute("data-state", "unchecked");
    });

    it("should sync form when editor has no buttons", () => {
      editorNodes = [];
      mockTemplateEditorContent = noButtonContent();
      render(<SideBar />);

      act(() => {
        vi.advanceTimersByTime(10);
      });

      const switches = screen.getAllByRole("switch");
      expect(switches[0]).toHaveAttribute("data-state", "unchecked");
      expect(switches[1]).toHaveAttribute("data-state", "unchecked");
    });

    it("should update form when editor update event fires with new state", () => {
      setSingleButtonEditor();
      render(<SideBar />);

      act(() => {
        vi.advanceTimersByTime(10);
      });

      const switches = screen.getAllByRole("switch");
      expect(switches[1]).toHaveAttribute("data-state", "unchecked");

      setButtonRowEditor();

      act(() => {
        fireEditorUpdate();
        vi.advanceTimersByTime(10);
      });

      expect(switches[1]).toHaveAttribute("data-state", "checked");
    });
  });

  // -------------------------------------------------------------------------
  // Initialization from templateEditorContent (no editor)
  // -------------------------------------------------------------------------

  describe("Initialization from templateEditorContent", () => {
    it("should initialize form from elemental content when editor is not available", () => {
      mockEditorAtom = null;
      mockTemplateEditorContent = twoButtonContent();

      render(<SideBar />);

      act(() => {
        vi.advanceTimersByTime(10);
      });

      const switches = screen.getAllByRole("switch");
      expect(switches[0]).toHaveAttribute("data-state", "checked");
      expect(switches[1]).toHaveAttribute("data-state", "checked");
    });

    it("should disable both buttons when no actions in content and no editor", () => {
      mockEditorAtom = null;
      mockTemplateEditorContent = noButtonContent();

      render(<SideBar />);

      act(() => {
        vi.advanceTimersByTime(10);
      });

      const switches = screen.getAllByRole("switch");
      expect(switches[0]).toHaveAttribute("data-state", "unchecked");
      expect(switches[1]).toHaveAttribute("data-state", "unchecked");
    });
  });

  // -------------------------------------------------------------------------
  // Debounced URL updates
  // -------------------------------------------------------------------------

  describe("Debounced URL updates", () => {
    it("should process URL changes after debounce", async () => {
      mockTemplateEditorContent = oneButtonContent();
      setSingleButtonEditor();

      render(<SideBar />);

      await act(async () => {
        vi.advanceTimersByTime(10);
      });

      mockSetTemplateEditorContent.mockClear();
      mockEditor.commands.command.mockClear();

      const urlInput = screen.getAllByPlaceholderText("https://example.com")[0];

      await act(async () => {
        fireEvent.change(urlInput, { target: { value: "http://new-url.com" } });
        vi.advanceTimersByTime(600);
      });

      // After debounce, the editor should have been updated via command or setContent
      expect(
        mockEditor.commands.command.mock.calls.length > 0 ||
          mockSetTemplateEditorContent.mock.calls.length > 0
      ).toBe(true);
    });
  });

  // -------------------------------------------------------------------------
  // Structural change creates correct elemental actions
  // -------------------------------------------------------------------------

  describe("Elemental action structure", () => {
    it("should create action with correct properties when enabling secondary button", async () => {
      mockTemplateEditorContent = oneButtonContent();
      setSingleButtonEditor();

      render(<SideBar />);

      await act(async () => {
        vi.advanceTimersByTime(10);
      });

      mockSetTemplateEditorContent.mockClear();

      const switches = screen.getAllByRole("switch");
      const secondarySwitch = switches[1];

      await act(async () => {
        fireEvent.click(secondarySwitch);
        vi.advanceTimersByTime(10);
      });

      expect(mockSetTemplateEditorContent).toHaveBeenCalled();
      const calledWith = mockSetTemplateEditorContent.mock.calls[0][0] as ElementalContent;
      const inboxChannel = calledWith.elements.find(
        (el: ElementalNode) => el.type === "channel" && el.channel === "inbox"
      ) as ElementalChannelNode | undefined;
      const actions = inboxChannel?.elements?.filter(
        (el: ElementalNode) => el.type === "action"
      ) as ElementalNode[];

      expect(actions[0]).toMatchObject({
        type: "action",
        content: expect.any(String),
        href: expect.any(String),
        align: "left",
      });
      expect(actions[1]).toMatchObject({
        type: "action",
        content: "Enter text",
        href: "",
        align: "left",
      });
    });

    it("should preserve non-action elements when toggling buttons", async () => {
      mockTemplateEditorContent = oneButtonContent();
      setSingleButtonEditor();

      render(<SideBar />);

      await act(async () => {
        vi.advanceTimersByTime(10);
      });

      mockSetTemplateEditorContent.mockClear();

      const switches = screen.getAllByRole("switch");

      await act(async () => {
        fireEvent.click(switches[1]);
        vi.advanceTimersByTime(10);
      });

      const calledWith = mockSetTemplateEditorContent.mock.calls[0][0] as ElementalContent;
      const inboxChannel = calledWith.elements.find(
        (el: ElementalNode) => el.type === "channel" && el.channel === "inbox"
      ) as ElementalChannelNode | undefined;
      const textElements = inboxChannel?.elements?.filter(
        (el: ElementalNode) => el.type === "text"
      );
      expect(textElements).toHaveLength(2);
    });

    it("emits no color, border or padding — the Inbox theme owns the look", async () => {
      // Regression: previously the SideBar emitted `border.color: "#000000"`
      // unconditionally, so filled buttons would ship with a 1px black ring
      // in production even though the editor renders them border-less. The
      // payload must mirror the editor — transparent border for filled,
      // visible (text-color) border for outlined. Secondary button defaults
      // to "outlined" by design, primary defaults to "filled", so this test
      // exercises both branches of the conditional with one toggle.
      mockTemplateEditorContent = oneButtonContent();
      setSingleButtonEditor();

      render(<SideBar />);

      await act(async () => {
        vi.advanceTimersByTime(10);
      });

      mockSetTemplateEditorContent.mockClear();

      const switches = screen.getAllByRole("switch");
      const secondarySwitch = switches[1];

      await act(async () => {
        fireEvent.click(secondarySwitch);
        vi.advanceTimersByTime(10);
      });

      const calledWith = mockSetTemplateEditorContent.mock.calls[0][0] as ElementalContent;
      const inboxChannel = calledWith.elements.find(
        (el: ElementalNode) => el.type === "channel" && el.channel === "inbox"
      ) as ElementalChannelNode | undefined;
      const actions = inboxChannel?.elements?.filter(
        (el: ElementalNode) => el.type === "action"
      ) as Array<ElementalNode & { border?: { color?: string } }>;

      expect(actions).toHaveLength(2);
      // The payload says what each button means and nothing about how it looks. The Inbox draws
      // it from its own theme, which follows the viewer's light or dark mode — a color stamped
      // here would freeze one mode's palette in and outrank any integrator theme.
      actions.forEach((action) => {
        const styled = action as ElementalNode & Record<string, unknown>;
        expect(styled.background_color).toBeUndefined();
        expect(styled.color).toBeUndefined();
        expect(styled.border).toBeUndefined();
        expect(styled.padding).toBeUndefined();
      });
      expect((actions[0] as ElementalNode & { style?: string }).style).toBe("button");
      expect((actions[1] as ElementalNode & { style?: string }).style).toBe("secondary");
    });
  });

  // -------------------------------------------------------------------------
  // Auto-save integration
  // -------------------------------------------------------------------------

  describe("Auto-save integration", () => {
    it("should set pendingAutoSave when structural change occurs", async () => {
      mockTemplateEditorContent = oneButtonContent();
      setSingleButtonEditor();

      render(<SideBar />);

      await act(async () => {
        vi.advanceTimersByTime(10);
      });

      mockSetPendingAutoSave.mockClear();

      const switches = screen.getAllByRole("switch");

      await act(async () => {
        fireEvent.click(switches[1]);
        vi.advanceTimersByTime(10);
      });

      expect(mockSetPendingAutoSave).toHaveBeenCalled();
    });
  });

  // -------------------------------------------------------------------------
  // Label sync via useInboxButtonSync
  // -------------------------------------------------------------------------

  describe("Label sync via useInboxButtonSync", () => {
    // ---- Editor → sidebar (buttonRow) ----

    it("should sync primary label from buttonRow node to sidebar input", async () => {
      setButtonRowEditor();
      mockTemplateEditorContent = twoButtonContent();

      render(<SideBar />);

      await act(async () => {
        vi.advanceTimersByTime(10);
      });

      const labelInputs = screen.getAllByPlaceholderText("Enter text");
      expect(labelInputs[0]).toHaveValue("Register");
    });

    it("should sync secondary label from buttonRow node to sidebar input", async () => {
      setButtonRowEditor();
      mockTemplateEditorContent = twoButtonContent();

      render(<SideBar />);

      await act(async () => {
        vi.advanceTimersByTime(10);
      });

      const labelInputs = screen.getAllByPlaceholderText("Enter text");
      expect(labelInputs[1]).toHaveValue("Enter text");
    });

    it("should update primary label when editor fires update with new buttonRow label", async () => {
      setButtonRowEditor();
      mockTemplateEditorContent = twoButtonContent();

      render(<SideBar />);

      await act(async () => {
        vi.advanceTimersByTime(10);
      });

      editorNodes = [
        {
          type: { name: "buttonRow" },
          attrs: { ...editorNodes[0].attrs, button1Label: "Updated Label" },
          pos: 0,
        },
      ];

      await act(async () => {
        fireEditorUpdate();
        vi.advanceTimersByTime(10);
      });

      const labelInputs = screen.getAllByPlaceholderText("Enter text");
      expect(labelInputs[0]).toHaveValue("Updated Label");
    });

    // ---- Editor → sidebar (single button) ----

    it("should sync primary label from single button node to sidebar input", async () => {
      setSingleButtonEditor();
      mockTemplateEditorContent = oneButtonContent();

      render(<SideBar />);

      await act(async () => {
        vi.advanceTimersByTime(10);
      });

      const labelInputs = screen.getAllByPlaceholderText("Enter text");
      expect(labelInputs[0]).toHaveValue("Register");
    });

    it("should update primary label when editor fires update with new single button label", async () => {
      setSingleButtonEditor();
      mockTemplateEditorContent = oneButtonContent();

      render(<SideBar />);

      await act(async () => {
        vi.advanceTimersByTime(10);
      });

      editorNodes = [
        {
          type: { name: "inboxAction" },
          attrs: { label: "Changed", link: "http://example.com" },
          pos: 0,
        },
      ];

      await act(async () => {
        fireEditorUpdate();
        vi.advanceTimersByTime(10);
      });

      const labelInputs = screen.getAllByPlaceholderText("Enter text");
      expect(labelInputs[0]).toHaveValue("Changed");
    });

    // ---- Sidebar → editor (buttonRow) ----

    it("should call editor.commands.command when typing in label with buttonRow", async () => {
      setButtonRowEditor();
      mockTemplateEditorContent = twoButtonContent();

      render(<SideBar />);

      await act(async () => {
        vi.advanceTimersByTime(10);
      });

      mockEditor.commands.command.mockClear();

      const labelInputs = screen.getAllByPlaceholderText("Enter text");

      await act(async () => {
        fireEvent.change(labelInputs[0], { target: { value: "New Primary" } });
        vi.advanceTimersByTime(10);
      });

      expect(mockEditor.commands.command).toHaveBeenCalled();
    });

    // ---- Sidebar → editor (single button) ----

    it("should call editor.chain when typing in label with single button", async () => {
      setSingleButtonEditor();
      mockTemplateEditorContent = oneButtonContent();

      render(<SideBar />);

      await act(async () => {
        vi.advanceTimersByTime(10);
      });

      mockEditor.chain.mockClear();

      const labelInputs = screen.getAllByPlaceholderText("Enter text");

      await act(async () => {
        fireEvent.change(labelInputs[0], { target: { value: "New Label" } });
        vi.advanceTimersByTime(10);
      });

      expect(mockEditor.chain).toHaveBeenCalled();
    });

    it("should call updateButtonLabelAndContent for single button sidebar-to-editor sync", async () => {
      setSingleButtonEditor();
      mockTemplateEditorContent = oneButtonContent();

      render(<SideBar />);

      await act(async () => {
        vi.advanceTimersByTime(10);
      });

      mockUpdateButtonLabelAndContent.mockClear();

      const labelInputs = screen.getAllByPlaceholderText("Enter text");

      await act(async () => {
        fireEvent.change(labelInputs[0], { target: { value: "Hello" } });
        vi.advanceTimersByTime(10);
      });

      expect(mockUpdateButtonLabelAndContent).toHaveBeenCalledWith(expect.anything(), 0, "Hello");
    });

    // ---- Focus guard ----

    it("should not overwrite sidebar label when sidebar form is focused", async () => {
      setButtonRowEditor();
      mockTemplateEditorContent = twoButtonContent();

      render(<SideBar />);

      await act(async () => {
        vi.advanceTimersByTime(10);
      });

      const labelInputs = screen.getAllByPlaceholderText("Enter text");
      expect(labelInputs[0]).toHaveValue("Register");

      // Focus the label input (which is inside [data-sidebar-form])
      await act(async () => {
        labelInputs[0].focus();
      });

      editorNodes = [
        {
          type: { name: "buttonRow" },
          attrs: { ...editorNodes[0].attrs, button1Label: "Should Not Appear" },
          pos: 0,
        },
      ];

      await act(async () => {
        fireEditorUpdate();
        vi.advanceTimersByTime(10);
      });

      // Value should NOT be overwritten because sidebar has focus
      expect(labelInputs[0]).not.toHaveValue("Should Not Appear");
    });

    // ---- Label changes excluded from debounced update path ----

    it("should not trigger debounced structural update when label changes", async () => {
      setSingleButtonEditor();
      mockTemplateEditorContent = oneButtonContent();

      render(<SideBar />);

      await act(async () => {
        vi.advanceTimersByTime(10);
      });

      mockSetTemplateEditorContent.mockClear();
      mockEditor.commands.setContent.mockClear();

      const labelInputs = screen.getAllByPlaceholderText("Enter text");

      await act(async () => {
        fireEvent.change(labelInputs[0], { target: { value: "New Label" } });
        vi.advanceTimersByTime(600);
      });

      // Label changes should only trigger immediate editor update via the hook,
      // NOT the debounced path that calls setTemplateEditorContent / setContent
      expect(mockSetTemplateEditorContent).not.toHaveBeenCalled();
      expect(mockEditor.commands.setContent).not.toHaveBeenCalled();
    });
  });
});
