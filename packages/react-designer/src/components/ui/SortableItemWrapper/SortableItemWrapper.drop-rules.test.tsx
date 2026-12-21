import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import { Provider, createStore } from "jotai";
import React from "react";
import type { Editor } from "@tiptap/react";
import type { DropRulesOptions } from "@/components/extensions/DropRules";
import { SortableItemWrapper } from "./SortableItemWrapper";

interface DropConfig {
  canDrop: (args: { source: { data: Record<string, unknown> } }) => boolean;
  getData: (args: {
    input: { clientY: number };
    element: HTMLElement;
    source?: { data: Record<string, unknown> };
  }) => {
    allowedEdges?: string[];
  };
}

interface DragConfig {
  canDrag?: () => boolean;
  onGenerateDragPreview?: (args: {
    nativeSetDragImage: () => void;
    source: { data: Record<string, unknown> };
  }) => void;
  onDragStart?: () => void;
  onDrop?: () => void;
}

let dropConfig: DropConfig | undefined;
let dragConfig: DragConfig | undefined;
let previewContainer: HTMLElement | undefined;

vi.mock("@atlaskit/pragmatic-drag-and-drop/combine", () => ({
  combine: vi.fn(() => () => {}),
}));

vi.mock("@atlaskit/pragmatic-drag-and-drop/element/adapter", () => ({
  draggable: vi.fn((config: DragConfig) => {
    dragConfig = config;
    return () => {};
  }),
  dropTargetForElements: vi.fn((config: DropConfig) => {
    dropConfig = config;
    return () => {};
  }),
  monitorForElements: vi.fn(() => () => {}),
}));

vi.mock("@atlaskit/pragmatic-drag-and-drop/element/set-custom-native-drag-preview", () => ({
  setCustomNativeDragPreview: vi.fn(
    ({ render }: { render: (args: { container: HTMLElement }) => void }) => {
      previewContainer = document.createElement("div");
      document.body.appendChild(previewContainer);
      render({ container: previewContainer });
    }
  ),
}));

vi.mock("@atlaskit/pragmatic-drag-and-drop-hitbox/closest-edge", () => ({
  attachClosestEdge: vi.fn((data: object, { allowedEdges }: { allowedEdges: string[] }) => ({
    ...data,
    allowedEdges,
  })),
  extractClosestEdge: vi.fn(() => null),
}));

const tippyProps = vi.hoisted(() => ({ current: [] as Record<string, unknown>[] }));

vi.mock("@tippyjs/react", () => ({
  default: (props: Record<string, unknown>) => {
    tippyProps.current.push(props);
    return null;
  },
}));

vi.mock("@tiptap/react", () => ({
  NodeViewWrapper: React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
    ({ children, ...props }, ref) => (
      <div ref={ref} {...props}>
        {children}
      </div>
    )
  ),
}));

/** A document of `count` paragraphs, the one with `id` at `index`, with these drop rules. */
const editorWith = (
  id: string,
  index: number,
  rules?: Partial<DropRulesOptions>,
  count = 3,
  nodeType: string | string[] = "paragraph"
) => {
  const nodes = Array.from({ length: count }, (_, i) => ({
    attrs: { id: i === index ? id : `other-${i}` },
    type: { name: Array.isArray(nodeType) ? nodeType[i] : nodeType },
  }));
  const doc = {
    childCount: count,
    child: (i: number) => nodes[i],
    nodeAt: (pos: number) => nodes[pos] ?? null,
    type: { name: "doc" },
    content: {
      forEach: (cb: (child: unknown, offset: number, i: number) => void) =>
        nodes.forEach((n, i) => cb(n, i, i)),
    },
    descendants: (cb: (node: unknown, pos: number, parent: unknown) => boolean | void) => {
      for (const [i, node] of nodes.entries()) {
        if (cb(node, i, doc) === false) return;
      }
    },
  };
  const extensions = rules
    ? [{ name: "dropRules", options: { fixedFirstBlock: false, sidebarTypes: null, ...rules } }]
    : [];
  return {
    state: { doc },
    isDestroyed: false,
    isEditable: false,
    setEditable: () => {},
    extensionManager: { extensions },
  } as unknown as Editor;
};

const mount = (
  rules?: Partial<DropRulesOptions>,
  index = 0,
  nodeType: string | string[] = "paragraph"
) => {
  render(
    <Provider store={createStore()}>
      <SortableItemWrapper id="block-1" editor={editorWith("block-1", index, rules, 3, nodeType)}>
        <p>Block</p>
      </SortableItemWrapper>
    </Provider>
  );
  return dropConfig!;
};

const sidebar = (dragType: string) => ({
  source: { data: { type: "sidebar", dragType, id: dragType } },
});
const edgesOf = (config: DropConfig, dragType?: string) =>
  config.getData({
    input: { clientY: 0 },
    element: document.body,
    source: dragType ? sidebar(dragType).source : undefined,
  }).allowedEdges;

describe("SortableItemWrapper drop rules", () => {
  beforeEach(() => {
    dropConfig = undefined;
    dragConfig = undefined;
  });

  afterEach(() => {
    cleanup();
  });

  describe("block actions", () => {
    /** What the tooltip anchored on this button says. */
    const tooltipOf = (button: HTMLElement) => {
      const props = tippyProps.current.find((p) =>
        (p.reference as HTMLElement | null)?.contains(button)
      );
      const renderTooltip = props?.render as ((attrs: object) => React.ReactElement) | undefined;
      return renderTooltip ? render(renderTooltip({})).container.textContent : null;
    };

    it.each(["Clear formatting", "Duplicate", "Delete"])(
      "labels the %s button with a tooltip",
      (name) => {
        tippyProps.current = [];
        mount();
        expect(tooltipOf(screen.getByRole("button", { name, hidden: true }))).toBe(name);
      }
    );
  });

  describe("sidebarTypes", () => {
    it("takes the listed blocks from the sidebar", () => {
      const config = mount({ sidebarTypes: ["text", "list"] });

      expect(config.canDrop(sidebar("text"))).toBe(true);
      expect(config.canDrop(sidebar("list"))).toBe(true);
    });

    it("refuses other blocks from the sidebar", () => {
      const config = mount({ sidebarTypes: ["text", "list"] });

      expect(config.canDrop(sidebar("image"))).toBe(false);
      expect(config.canDrop(sidebar("button"))).toBe(false);
    });

    it("still takes blocks moved within the editor", () => {
      const config = mount({ sidebarTypes: ["text", "list"] });

      expect(
        config.canDrop({ source: { data: { type: "editor", dragType: "image", id: "x" } } })
      ).toBe(true);
    });
  });

  describe("fixedFirstBlock", () => {
    it("lets nothing land above the first block", () => {
      expect(edgesOf(mount({ fixedFirstBlock: true }, 0))).toEqual(["bottom"]);
    });

    it("keeps the usual edges for the blocks after it", () => {
      expect(edgesOf(mount({ fixedFirstBlock: true }, 1))).toEqual(["top"]);
      expect(edgesOf(mount({ fixedFirstBlock: true }, 2))).toEqual(["top", "bottom"]);
    });

    it("does not let the first block be dragged", () => {
      mount({ fixedFirstBlock: true }, 0);

      expect(dragConfig!.canDrag!()).toBe(false);
    });

    it("lets the blocks after it be dragged", () => {
      mount({ fixedFirstBlock: true }, 1);

      expect(dragConfig!.canDrag!()).toBe(true);
    });
  });

  describe("trailingTypes (MS Teams buttons)", () => {
    const rules = { trailingTypes: ["button"] };

    it("refuses a button on any other block, so the editor drop zone ends the row with it", () => {
      const config = mount(rules, 1, "paragraph");

      expect(config.canDrop(sidebar("button"))).toBe(false);
      expect(
        config.canDrop({ source: { data: { type: "editor", dragType: "button", id: "x" } } })
      ).toBe(false);
    });

    it("still takes other blocks on other blocks", () => {
      expect(mount(rules, 1, "paragraph").canDrop(sidebar("text"))).toBe(true);
    });

    it("drops a button beside another button", () => {
      const config = mount(rules, 1, "button");

      expect(config.canDrop(sidebar("button"))).toBe(true);
      expect(edgesOf(config, "button")).toEqual(["left", "right"]);
    });

    it("treats a button preset like a button", () => {
      expect(mount(rules, 1, "paragraph").canDrop(sidebar("button:portal"))).toBe(false);
      expect(edgesOf(mount(rules, 1, "button"), "button:portal")).toEqual(["left", "right"]);
    });

    it("refuses a block dropped on itself unless it drags whole", () => {
      expect(
        mount(rules, 1, "button").canDrop({
          source: { data: { type: "editor", dragType: "button", id: "block-1", index: 1 } },
        })
      ).toBe(false);
    });

    it("takes a dragged button back on its own slot, to keep it in place", () => {
      const config = mount({ ...rules, wholeDragTypes: ["button"] }, 1, "button");

      expect(
        config.canDrop({
          source: { data: { type: "editor", dragType: "button", id: "block-1", index: 1 } },
        })
      ).toBe(true);
    });

    it("moves a button beside the hovered one, by the half under the pointer", () => {
      const config = mount(rules, 1, "button");
      const edges = config.getData({
        input: { clientY: 0 },
        element: document.body,
        source: { data: { type: "editor", dragType: "button", id: "src", index: 0 } },
      }).allowedEdges;

      expect(edges).toEqual(["left", "right"]);
    });

    it.each(["text", "list", "jsonnet", "divider", "heading", "image"])(
      "refuses a %s on a button, from the sidebar or moved, so it stays in the body",
      (dragType) => {
        const config = mount(rules, 1, "button");

        expect(config.canDrop(sidebar(dragType))).toBe(false);
        expect(config.canDrop({ source: { data: { type: "editor", dragType, id: "x" } } })).toBe(
          false
        );
      }
    );

    it("lets the last body block take drops below it, ahead of the buttons", () => {
      const types = ["paragraph", "jsonnet", "button"];

      expect(edgesOf(mount(rules, 1, types), "text")).toEqual(["top", "bottom"]);
      expect(edgesOf(mount(rules, 0, types), "text")).toEqual(["top"]);
    });

    it("keeps one edge for a body block followed by more body", () => {
      expect(edgesOf(mount(rules, 0, ["paragraph", "button", "jsonnet"]), "text")).toEqual(["top"]);
    });

    it("takes any block on a button once the card's row is off (Text format)", () => {
      expect(mount({ trailingTypes: null }, 1, "button").canDrop(sidebar("jsonnet"))).toBe(true);
    });
  });

  describe("drag ghost", () => {
    const wrapper = () => document.querySelector<HTMLElement>("[data-node-view-wrapper]")!;

    it.each(["paragraph", "heading", "list", "imageBlock", "divider", "jsonnet"])(
      "dims a dragged %s in its slot, without moving it, and restores it on drop",
      (nodeType) => {
        mount(undefined, 1, nodeType);
        expect(wrapper().className).not.toContain("courier-opacity-40");

        act(() => dragConfig!.onDragStart!());
        expect(wrapper().className).toContain("courier-opacity-40");
        expect(wrapper().className).not.toContain("courier-hidden");

        act(() => dragConfig!.onDrop!());
        expect(wrapper().className).not.toContain("courier-opacity-40");
      }
    );

    it("dims a dragged Teams button the same way while it is over its own slot", () => {
      mount({ trailingTypes: ["button"], wholeDragTypes: ["button"] }, 1, "button");

      act(() => dragConfig!.onDragStart!());
      expect(wrapper().className).toContain("courier-opacity-40");
    });
  });

  describe("without rules (every other channel)", () => {
    it("takes any sidebar block", () => {
      const config = mount();

      expect(config.canDrop(sidebar("image"))).toBe(true);
      expect(config.canDrop(sidebar("button"))).toBe(true);
    });

    it("keeps the usual edges", () => {
      expect(edgesOf(mount(undefined, 0))).toEqual(["top"]);
      expect(edgesOf(mount(undefined, 2))).toEqual(["top", "bottom"]);
    });

    it("lets the first block be dragged", () => {
      mount(undefined, 0);

      expect(dragConfig!.canDrag?.() ?? true).toBe(true);
    });
  });

  // The preview is mounted on the body, where `styles.scoped.css` only reaches marked portals.
  it("marks the drag preview container as a designer portal", () => {
    previewContainer = undefined;
    mount();

    act(() =>
      dragConfig!.onGenerateDragPreview!({
        nativeSetDragImage: () => {},
        source: { data: { dragType: "text" } },
      })
    );

    const container = previewContainer as HTMLElement | undefined;
    expect(container?.hasAttribute("data-courier-portal")).toBe(true);
    container?.remove();
  });
});

describe("SortableItemWrapper block actions", () => {
  afterEach(() => {
    cleanup();
  });

  it("puts the actions in the rail a channel can make them stick in", () => {
    mount();

    const panel = screen.getByRole("button", { name: "Delete" }).closest(".courier-actions-panel");
    expect(panel?.parentElement).toHaveClass("courier-actions-rail");
  });
});
