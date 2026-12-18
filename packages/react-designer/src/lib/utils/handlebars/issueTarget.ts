import type { ElementalContent } from "@/types/elemental.types";
import { canvasBlockIndexByElement, nearestCanvasBlock } from "./canvasIssues";
import type { TemplateIssue } from "./templateIssues";

/**
 * The `data-issue-field` names an input carries so an issue can focus it.
 *
 * Sidebar forms tag the wrapper of each input with one of these, and a host
 * tags its own fields (the email subject, CC, …) with the same attribute, so
 * one lookup reaches either.
 */
export const ISSUE_FIELD = {
  /** A button's label. */
  label: "label",
  /** A button's or an image's link. */
  href: "href",
  /** An image's source URL. */
  src: "src",
  /** In-App's second button, edited in the same form as the first. */
  secondLabel: "label-2",
  secondHref: "href-2",
  /** A list's data path. */
  loop: "loop",
  /** A block's display conditions. */
  conditions: "if",
  /** An HTML block's code. */
  code: "code",
  /** A button's colour. */
  color: "color",
  /** Host fields: the email header and the code-mode HTML. */
  subject: "subject",
  preheader: "preheader",
  cc: "cc",
  bcc: "bcc",
  from: "from",
  replyTo: "replyTo",
  html: "html",
} as const;

/**
 * Email fields edited outside the canvas, by the host. The canvas has no
 * title: the subject bar is where it is edited.
 */
const EMAIL_HOST_FIELDS: Partial<Record<string, IssueFieldKey>> = {
  title: ISSUE_FIELD.subject,
  subject: ISSUE_FIELD.subject,
  preheader: ISSUE_FIELD.preheader,
  cc: ISSUE_FIELD.cc,
  bcc: ISSUE_FIELD.bcc,
  from: ISSUE_FIELD.from,
  replyTo: ISSUE_FIELD.replyTo,
  html: ISSUE_FIELD.html,
};

export type IssueFieldKey = (typeof ISSUE_FIELD)[keyof typeof ISSUE_FIELD];

/** Where an issue sends the author to fix it. */
export interface IssueTarget {
  channel: string;
  /** A translation's issue is fixed in that locale, not on the base canvas. */
  locale?: string;
  /** The top-level canvas block to select. */
  blockIndex?: number;
  /** Inside a column: the nth block in it, in document order. */
  leaf?: number;
  /** The input to focus; absent when the canvas text itself is the input. */
  field?: IssueFieldKey;
  /** A WhatsApp button, drawn under the bubble rather than in the editor. */
  whatsappButton?: number;
}

interface ElementNode {
  type?: string;
  elements?: unknown[];
  visible?: boolean;
}

/** Elemental nodes that only hold other blocks; the canvas draws them as a column. */
const CONTAINERS = new Set(["columns", "column", "group"]);

const channelElements = (
  content: ElementalContent | null | undefined,
  channel: string
): ElementNode[] => {
  const node = content?.elements?.find(
    (element) => element.type === "channel" && (element as { channel?: string }).channel === channel
  ) as ElementNode | undefined;
  return (node?.elements ?? []) as ElementNode[];
};

/** The blocks under a container, in document order. */
function leavesOf(node: ElementNode, out: ElementNode[] = []): ElementNode[] {
  for (const child of (node.elements ?? []) as ElementNode[]) {
    if (!child || typeof child !== "object") continue;
    if (CONTAINERS.has(child.type ?? "")) leavesOf(child, out);
    else out.push(child);
  }
  return out;
}

/** The element an issue's path leads to, and its place among the container's blocks. */
function resolvePath(
  top: ElementNode,
  path: number[] | undefined
): { node: ElementNode; leaf?: number } {
  if (!path?.length || !CONTAINERS.has(top.type ?? "")) return { node: top };
  let node = top;
  for (const index of path) {
    if (!CONTAINERS.has(node.type ?? "")) break;
    const child = (node.elements ?? [])[index] as ElementNode | undefined;
    if (!child) break;
    node = child;
  }
  const leaf = leavesOf(top).indexOf(node);
  return leaf === -1 ? { node: top } : { node, leaf };
}

/** Which sidebar input holds this field of this kind of element, if any. */
function fieldOf(node: ElementNode, field: string, second: boolean): IssueFieldKey | undefined {
  if (field === "if") return ISSUE_FIELD.conditions;
  if (field === "loop") return node.type === "list" ? ISSUE_FIELD.loop : undefined;
  switch (node.type) {
    case "action":
      if (field === "href") return second ? ISSUE_FIELD.secondHref : ISSUE_FIELD.href;
      if (field === "content") return second ? ISSUE_FIELD.secondLabel : ISSUE_FIELD.label;
      if (field === "color") return ISSUE_FIELD.color;
      return undefined;
    case "image":
      if (field === "src") return ISSUE_FIELD.src;
      if (field === "href") return ISSUE_FIELD.href;
      return undefined;
    case "html":
      return field === "content" ? ISSUE_FIELD.code : undefined;
    default:
      // Text, quotes, lists and titles are edited on the canvas itself.
      return undefined;
  }
}

/**
 * Where an issue points: the block to select and the input to focus.
 *
 * The one place that maps the detectors' `channel` / `elementIndex` / `field`
 * onto the editor, so the canvas pill, a host's issue list and its channel
 * icons all land on the same spot.
 */
export function issueTarget(
  issue: TemplateIssue,
  content: ElementalContent | null | undefined
): IssueTarget {
  const base: IssueTarget = {
    channel: issue.channel,
    ...(issue.locale ? { locale: issue.locale } : {}),
  };

  if (issue.channel === "email") {
    const host = EMAIL_HOST_FIELDS[issue.field];
    // `html` is the code-mode body only when it is the channel's own `raw`.
    if (host && (host !== ISSUE_FIELD.html || issue.elementIndex === undefined))
      return { ...base, field: host };
  }
  if (issue.elementIndex === undefined) return base;

  const elements = channelElements(content, issue.channel);
  const top = elements[issue.elementIndex];
  const empty: ElementNode = {};
  const { node, leaf } = top ? resolvePath(top, issue.path) : { node: empty, leaf: undefined };

  // Buttons are the only actions on a channel, and In-App and WhatsApp edit
  // them by position rather than as a selected block.
  const actionOrdinal =
    node.type === "action"
      ? elements
          .slice(0, issue.elementIndex)
          .filter((element) => element?.type === "action" && element.visible !== false).length
      : -1;

  if (issue.channel === "whatsapp" && node.type === "action") {
    return { ...base, whatsappButton: actionOrdinal, field: fieldOf(node, issue.field, false) };
  }

  const field = fieldOf(node, issue.field, issue.channel === "inbox" && actionOrdinal === 1);
  const blockIndex = nearestCanvasBlock(
    canvasBlockIndexByElement(content, issue.channel),
    issue.elementIndex
  );

  return {
    ...base,
    ...(blockIndex === undefined ? {} : { blockIndex }),
    ...(leaf === undefined ? {} : { leaf }),
    ...(field ? { field } : {}),
  };
}
