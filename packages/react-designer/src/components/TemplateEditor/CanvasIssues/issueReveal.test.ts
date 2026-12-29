import { selectedNodeAtom } from "@/components/ui/TextMenu/store";
import type { TemplateIssue } from "@/lib/utils/handlebars/templateIssues";
import { channelAtom } from "@/store";
import type { Editor } from "@tiptap/core";
import { Schema, type Node as ProseMirrorNode } from "@tiptap/pm/model";
import { createStore } from "jotai";
import { afterEach, describe, expect, it, vi } from "vitest";
import { enabledChannelsAtom, templateEditorAtom } from "../store";
import {
  caretForIssue,
  findIssueField,
  focusIssueField,
  focusIssueFieldWhenReady,
  issueRevealRequestAtom,
  keepCaret,
  REVEAL_ISSUE_FIELD_EVENT,
  revealTemplateIssueAtom,
  targetPosition,
} from "./issueReveal";

const schema = new Schema({
  nodes: {
    doc: { content: "block+" },
    text: { group: "inline" },
    paragraph: { group: "block", content: "inline*" },
    button: { group: "block", atom: true },
    column: { group: "block", content: "columnRow" },
    columnRow: { content: "columnCell+" },
    columnCell: { content: "block+" },
    handlebarsExpression: {
      group: "inline",
      inline: true,
      atom: true,
      attrs: { raw: { default: "" } },
    },
  },
});

const p = (...content: (ProseMirrorNode | ProseMirrorNode[])[]) =>
  schema.node("paragraph", null, content.flat());

/** Just the state a reveal reads. */
const editorOf = (doc: ReturnType<typeof schema.node>) => ({ state: { doc } }) as unknown as Editor;

const issue = (over: Partial<TemplateIssue> = {}): TemplateIssue => ({
  severity: "blocking",
  code: "unclosed-block",
  message: "",
  channel: "slack",
  field: "content",
  elementIndex: 0,
  raw: "",
  occurrence: 0,
  ...over,
});

const visible = (element: HTMLElement) => {
  element.getClientRects = () => [{}] as unknown as DOMRectList;
  return element;
};

afterEach(() => {
  document.body.innerHTML = "";
});

describe("revealTemplateIssueAtom", () => {
  it("switches to the issue's channel and drops the old channel's selection", () => {
    const store = createStore();
    store.set(channelAtom, "email");
    store.set(enabledChannelsAtom, ["email", "slack"]);
    store.set(templateEditorAtom, {} as never);
    store.set(selectedNodeAtom, {} as never);

    store.set(revealTemplateIssueAtom, issue({ channel: "slack" }));

    expect(store.get(channelAtom)).toBe("slack");
    expect(store.get(templateEditorAtom)).toBeNull();
    expect(store.get(selectedNodeAtom)).toBeNull();
    expect(store.get(issueRevealRequestAtom)?.issue.channel).toBe("slack");
  });

  it("keeps the editor when the issue is on the channel on screen", () => {
    const store = createStore();
    const editor = editorOf(schema.node("doc", null, [p()]));
    store.set(channelAtom, "slack");
    store.set(templateEditorAtom, editor);
    store.set(revealTemplateIssueAtom, issue({ channel: "slack" }));
    expect(store.get(templateEditorAtom)).toBe(editor);
  });

  it.each(["webhook", "whatsapp", "template"])(
    "stays put and drops the request for %s, which has no canvas on screen",
    (channel) => {
      const store = createStore();
      const editor = editorOf(schema.node("doc", null, [p()]));
      store.set(channelAtom, "email");
      store.set(enabledChannelsAtom, ["email", "slack"]);
      store.set(templateEditorAtom, editor);

      store.set(revealTemplateIssueAtom, issue({ channel }));

      expect(store.get(channelAtom)).toBe("email");
      expect(store.get(templateEditorAtom)).toBe(editor);
      expect(store.get(issueRevealRequestAtom)).toBeNull();
    }
  );

  // A host drawing its own tabs without `rendersTabs` publishes no list.
  it("switches without a tab list, as before tabs were checked", () => {
    const store = createStore();
    store.set(channelAtom, "email");
    store.set(revealTemplateIssueAtom, issue({ channel: "slack" }));
    expect(store.get(channelAtom)).toBe("slack");
  });

  it("still drops a channel the editor can't draw when there is no tab list", () => {
    const store = createStore();
    store.set(channelAtom, "email");
    store.set(revealTemplateIssueAtom, issue({ channel: "webhook" }));
    expect(store.get(channelAtom)).toBe("email");
    expect(store.get(issueRevealRequestAtom)).toBeNull();
  });

  it("gives each request its own nonce, so a repeated click goes again", () => {
    const store = createStore();
    store.set(enabledChannelsAtom, ["email", "slack"]);
    store.set(revealTemplateIssueAtom, issue());
    const first = store.get(issueRevealRequestAtom)?.nonce;
    store.set(revealTemplateIssueAtom, issue());
    expect(store.get(issueRevealRequestAtom)?.nonce).not.toBe(first);
  });
});

describe("targetPosition", () => {
  const doc = schema.node("doc", null, [
    p(schema.text("intro")),
    schema.node("column", null, [
      schema.node("columnRow", null, [
        schema.node("columnCell", null, [p(schema.text("left"))]),
        schema.node("columnCell", null, [p(schema.text("right")), schema.node("button")]),
      ]),
    ]),
  ]);

  it("finds a top-level block", () => {
    const editor = editorOf(doc);
    expect(
      doc.nodeAt(targetPosition(editor, { channel: "email", blockIndex: 0 })!)?.type.name
    ).toBe("paragraph");
  });

  it("finds the nth block inside a column", () => {
    const editor = editorOf(doc);
    const pos = targetPosition(editor, { channel: "email", blockIndex: 1, leaf: 2 });
    expect(doc.nodeAt(pos!)?.type.name).toBe("button");
    const right = targetPosition(editor, { channel: "email", blockIndex: 1, leaf: 1 });
    expect(doc.nodeAt(right!)?.textContent).toBe("right");
  });

  it("has nothing past the last block, so a just-mounted editor is waited for", () => {
    expect(targetPosition(editorOf(doc), { channel: "email", blockIndex: 5 })).toBeUndefined();
  });
});

describe("caretForIssue", () => {
  it("lands right after the chip the issue is about", () => {
    const chip = schema.node("handlebarsExpression", { raw: "{{#if data.vip}}" });
    const block = p(schema.text("Hello "), chip, schema.text(" there"));
    // Block at 0: its content starts at 1, "Hello " is 6, the chip is 1.
    expect(caretForIssue(block, 0, "{{#if data.vip}}")).toBe(8);
  });

  it("lands after the expression when it is plain text", () => {
    const block = p(schema.text("Hi {{round}} x"));
    expect(caretForIssue(block, 10, "{{round}}")).toBe(10 + 1 + 3 + 9);
  });

  it("falls back to the end when the expression is not found", () => {
    expect(caretForIssue(p(schema.text("Hi")), 0, "{{x}}")).toBe("end");
    expect(caretForIssue(p(schema.text("Hi")), 0, "")).toBe("end");
  });
});

describe("focusing a field", () => {
  it("finds the visible copy of a field", () => {
    document.body.innerHTML =
      '<div data-issue-field="href" id="hidden"></div><div data-issue-field="href" id="shown"></div>';
    visible(document.getElementById("shown")!);
    expect(findIssueField("href", () => document)?.id).toBe("shown");
  });

  // Two designers on the page, each with a button's sidebar open.
  it("focuses the field in the revealing editor, not another editor's", () => {
    document.body.innerHTML =
      '<div id="first"><div data-issue-field="label"><input id="a"></div></div>' +
      '<div id="second"><div data-issue-field="label"><input id="b"></div></div>';
    document.querySelectorAll<HTMLElement>("[data-issue-field]").forEach(visible);
    const second = document.getElementById("second")!;

    expect(findIssueField("label", () => second)?.querySelector("input")?.id).toBe("b");
    focusIssueFieldWhenReady("label", () => second, 0)();
    expect(document.activeElement?.id).toBe("b");
  });

  // The revealing editor's sidebar renders a frame after the selection.
  it("waits for its own editor's field instead of taking another editor's", () => {
    document.body.innerHTML =
      '<div class="theme-container"><div data-issue-field="label"><input id="a"></div></div>' +
      '<div class="theme-container" id="second"></div>';
    const second = document.getElementById("second")!;
    visible(document.querySelector<HTMLElement>("[data-issue-field]")!);

    expect(findIssueField("label", () => second)).toBeNull();
    const stop = focusIssueFieldWhenReady("label", () => second, 3);
    expect(document.activeElement?.id).not.toBe("a");
    stop();
  });

  it("waits while the switched-to channel has no editor yet", () => {
    document.body.innerHTML =
      '<div class="theme-container"><div data-issue-field="label"><input id="a"></div></div>';
    visible(document.querySelector<HTMLElement>("[data-issue-field]")!);
    expect(findIssueField("label", () => null)).toBeNull();
  });

  it("falls back to the page for a field the host renders outside the editor", () => {
    document.body.innerHTML =
      '<div data-issue-field="subject" id="subject"></div><div id="designer"></div>';
    visible(document.getElementById("subject")!);
    expect(findIssueField("subject", () => document.getElementById("designer"))?.id).toBe(
      "subject"
    );
  });

  it("focuses the input inside the wrapper, not a prefix button before it", () => {
    document.body.innerHTML =
      '<div data-issue-field="href"><button id="prefix">https://</button><textarea id="input"></textarea></div>';
    const wrapper = document.querySelector<HTMLElement>("[data-issue-field]")!;
    expect(focusIssueField(wrapper)).toBe(true);
    expect(document.activeElement?.id).toBe("input");
  });

  it("puts the caret at the end of a variable editor", () => {
    const focus = vi.fn();
    document.body.innerHTML = '<div data-issue-field="label"><div class="ProseMirror"></div></div>';
    const editable = document.querySelector<HTMLElement>(".ProseMirror")!;
    Object.assign(editable, { editor: { isDestroyed: false, commands: { focus } } });
    focusIssueField(document.querySelector<HTMLElement>("[data-issue-field]")!);
    expect(focus).toHaveBeenCalledWith("end", { scrollIntoView: false });
  });

  // The browser's own scrollIntoView also shifted the designer's clipped layout box.
  it("scrolls only the field's own scroller", () => {
    document.body.innerHTML =
      '<div id="clip" style="overflow-y: hidden"><div id="panel" style="overflow-y: auto"><div data-issue-field="href"><input /></div></div></div>';
    const clip = document.getElementById("clip")!;
    const panel = document.getElementById("panel")!;
    const wrapper = document.querySelector<HTMLElement>("[data-issue-field]")!;
    const input = wrapper.querySelector("input")!;
    const rect = (top: number, height: number) => () => new DOMRect(0, top, 100, height);
    panel.getBoundingClientRect = rect(0, 400);
    input.getBoundingClientRect = rect(900, 40);
    Object.defineProperty(panel, "clientHeight", { value: 400 });
    const panelScroll = vi.fn();
    const clipScroll = vi.fn();
    Object.assign(panel, { scrollTo: panelScroll });
    Object.assign(clip, { scrollTo: clipScroll });
    input.scrollIntoView = vi.fn();

    focusIssueField(wrapper);

    expect(panelScroll).toHaveBeenCalledWith({ top: 720, behavior: "smooth" });
    expect(clipScroll).not.toHaveBeenCalled();
    expect(input.scrollIntoView).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(input);
  });

  it("asks a host to show a hidden field, then focuses it once shown", async () => {
    document.body.innerHTML =
      '<section id="host"><div data-issue-field="cc"><input id="cc" /></div></section>';
    const host = document.getElementById("host")!;
    const wrapper = document.querySelector<HTMLElement>("[data-issue-field]")!;
    const asked = vi.fn(() => visible(wrapper));
    host.addEventListener(REVEAL_ISSUE_FIELD_EVENT, asked);

    focusIssueFieldWhenReady("cc", () => document, 5);
    await new Promise((resolve) => setTimeout(resolve, 100));

    expect(asked).toHaveBeenCalledTimes(1);
    expect(document.activeElement?.id).toBe("cc");
  });
});

describe("keeping the caret on a channel just opened", () => {
  const frames: FrameRequestCallback[] = [];
  const runFrames = () => {
    while (frames.length) frames.shift()!(0);
  };
  const editorStub = (focused: { value: boolean }): Editor => {
    const stub: Pick<Editor, "isDestroyed" | "isFocused"> = {
      isDestroyed: false,
      get isFocused() {
        return focused.value;
      },
    };
    return stub as Editor;
  };

  it("puts the caret back when the mount drops focus to the page", () => {
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => frames.push(cb));
    const focused = { value: false };
    const select = vi.fn(() => {
      focused.value = true;
    });
    keepCaret(editorStub(focused), select, 3);
    runFrames();
    expect(select).toHaveBeenCalledTimes(1);
  });

  it("stops once the user clicks", () => {
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => frames.push(cb));
    const select = vi.fn();
    keepCaret(editorStub({ value: false }), select, 3);
    document.dispatchEvent(new Event("pointerdown"));
    runFrames();
    expect(select).not.toHaveBeenCalled();
  });

  it("takes a field back from the editor a channel focuses on load", () => {
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => frames.push(cb));
    document.body.innerHTML =
      '<div data-issue-field="subject"><input id="subject" /></div><textarea id="canvas"></textarea>';
    visible(document.querySelector<HTMLElement>("[data-issue-field]")!);
    focusIssueFieldWhenReady("subject", () => document, 0);
    document.getElementById("canvas")!.focus();
    runFrames();
    expect(document.activeElement?.id).toBe("subject");
  });
});
