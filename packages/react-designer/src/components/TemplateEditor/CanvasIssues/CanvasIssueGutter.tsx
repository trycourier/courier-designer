import { Tooltip } from "@/components/ui/Tooltip";
import { useTemplateIssues } from "@/hooks/useTemplateIssues";
import { cn } from "@/lib/utils";
import {
  canvasBlockIndexByElement,
  canvasIssueKey,
  canvasIssuesByBlock,
  type CanvasBlockIssues,
} from "@/lib/utils/handlebars/canvasIssues";
import type { TemplateIssue, TemplateIssueSeverity } from "@/lib/utils/handlebars/templateIssues";
import { useAtomValue, useSetAtom } from "jotai";
import { CircleX, TriangleAlert } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { placedCanvasIssuesAtom, templateEditorAtom, templateEditorContentAtom } from "../store";
import { useIssueReveal, useRevealTemplateIssue } from "./issueReveal";
import { selectedNodeAtom } from "@/components/ui/TextMenu/store";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";

/**
 * Severity lives in the icon's theme colour; the pill and tooltip themselves
 * are neutral surfaces, so they read the same on a light or dark canvas.
 */
const SEVERITY = {
  blocking: { label: "Error", Icon: CircleX, tone: "courier-text-destructive" },
  warning: { label: "Warning", Icon: TriangleAlert, tone: "courier-text-warning" },
} as const satisfies Record<TemplateIssueSeverity, unknown>;

const PILL_CLASSES = cn(
  "courier-inline-flex courier-items-center courier-gap-1.5 courier-h-6 courier-px-2",
  "courier-rounded-md courier-border courier-border-border courier-bg-popover courier-shadow-sm",
  "courier-text-xs courier-leading-4 courier-font-medium courier-text-popover-foreground",
  "courier-max-w-full courier-pointer-events-auto hover:courier-bg-secondary",
  "focus-visible:courier-outline-none focus-visible:courier-ring-2 focus-visible:courier-ring-ring"
);

const PillContent = ({
  issues,
  severity,
}: {
  issues: TemplateIssue[];
  severity: TemplateIssueSeverity;
}) => {
  const { Icon, tone } = SEVERITY[severity];
  const { label, message } = pillSummary(issues);
  return (
    <>
      <Icon size={12} className={cn("courier-shrink-0", tone)} />
      <span className="courier-shrink-0">{label}</span>
      {message && (
        <span className="courier-truncate courier-font-normal courier-text-muted-foreground">
          {message}
        </span>
      )}
    </>
  );
};

/** Space between the email body and the pill, and the widest a pill may get. */
const GUTTER_GAP = 12;
const PILL_MAX_WIDTH = 200;
/** The pill's own height, which is what it is centred by. */
const PILL_HEIGHT = 24;
/** Beyond this many issues the tooltip scrolls rather than growing. */
const TOOLTIP_SCROLL_AFTER = 6;

/**
 * What the pill says.
 *
 * One issue gets its message, since that is the whole story. Several get counts
 * only — a first message with the rest hidden reads as though the others were
 * footnotes, and the tooltip is where they all are anyway.
 */
export function pillSummary(issues: TemplateIssue[]): { label: string; message?: string } {
  if (issues.length === 1) {
    const [issue] = issues;
    return { label: SEVERITY[issue.severity].label, message: issue.message };
  }

  const errors = issues.filter((issue) => issue.severity === "blocking").length;
  const warnings = issues.length - errors;
  return {
    label: [
      errors > 0 ? `${errors} error${errors === 1 ? "" : "s"}` : undefined,
      warnings > 0 ? `${warnings} warning${warnings === 1 ? "" : "s"}` : undefined,
    ]
      .filter(Boolean)
      .join(" \u00b7 "),
  };
}

/** What a screen reader hears: the count, then the first message. */
export function pillAriaLabel(issues: TemplateIssue[]): string {
  const { label, message } = pillSummary(issues);
  return `${label}: ${message ?? issues[0]?.message ?? ""}`;
}

/**
 * Centre the pill on the block's FIRST line rather than on the block.
 *
 * A paragraph of six lines carries its issue in one of them, and a pill beside
 * the middle of the block reads as being about all six.
 */
export function pillTop(block: HTMLElement, blockTop: number): number {
  const style = getComputedStyle(block);
  const lineHeight = Number.parseFloat(style.lineHeight);
  const firstLine = Number.isFinite(lineHeight) && lineHeight > 0 ? lineHeight : block.clientHeight;
  // The first line starts below the block's own padding, and below whatever
  // margin its first child brings with it — without those the pill sat a few
  // pixels high of the text it is about.
  const padding = Number.parseFloat(style.paddingTop) || 0;
  const child = block.firstElementChild;
  const childMargin = child ? Number.parseFloat(getComputedStyle(child).marginTop) || 0 : 0;
  return Math.round(blockTop + padding + childMargin + (firstLine - PILL_HEIGHT) / 2);
}

interface PlacedNote extends CanvasBlockIssues {
  top: number;
  left: number;
  /** Top and bottom of the block itself, for deciding what is on screen. */
  blockTop: number;
  blockBottom: number;
}

/** What is scrolled out of sight, and where the counts go. */
interface EdgeCounts {
  above: number;
  below: number;
  aboveTop: number;
  belowTop: number;
}

/**
 * How tall the overlay has to be.
 *
 * The canvas scrolls, and an `inset-0` overlay is only as tall as the container's
 * client box — so every note below the first screen was clipped away on a long
 * template. The overlay is absolutely positioned, so it scrolls with the content
 * either way; it just has to be as tall as that content.
 */
export function gutterHeight(host: HTMLElement | null | undefined): number | undefined {
  if (!host) return undefined;
  return Math.max(host.scrollHeight, host.clientHeight) || undefined;
}

/**
 * The edge a note has to clear.
 *
 * Not the ProseMirror element: the white sheet around it is padded, so measuring
 * the editor put every note inside the body's right padding, over the email.
 * The sheet is what the reader sees as the message, so the gutter starts after
 * that.
 */
export function bodyEdgeElement(editorDom: HTMLElement): HTMLElement {
  return (
    // What a host can tag when its own frame is wider than the editor: a phone
    // bezel, a message bubble, a lane. Measured in Studio, the editor element
    // ends well inside those, so pills drawn from it landed ON the frame.
    (editorDom.closest("[data-issue-gutter-edge]") as HTMLElement | null) ??
    (editorDom.closest(".courier-editor-main") as HTMLElement | null) ??
    (editorDom.closest("[data-testid='email-body-frame']") as HTMLElement | null) ??
    editorDom
  );
}

/** The nearest ancestor that scrolls, whose visible box a pill has to stay in. */
export function scrollParentOf(element: HTMLElement | null): HTMLElement | null {
  let node = element?.parentElement ?? null;
  while (node) {
    const { overflowY } = getComputedStyle(node);
    if (overflowY === "auto" || overflowY === "scroll") return node;
    node = node.parentElement;
  }
  return null;
}

/** Nothing narrower than this is worth a pill; below it, we go inside. */
const PILL_MIN_WIDTH = 96;

/** A selected block's actions panel sits this far past the block's right edge (`right-[-44px]`), plus a gap. */
const ACTIONS_CLEARANCE = 52;

/**
 * Room a canvas without a side margin (Slack) keeps clear right of its blocks,
 * for the actions panel and the pill. Published as `--courier-issue-lane` on the
 * gutter edge while the gutter is on; a channel opts in by padding with it.
 */
export const ISSUE_LANE_WIDTH = 220;

/**
 * Where a pill goes, given the room beside the canvas.
 *
 * The email canvas has a wide margin to its right and the pills sit in it. The
 * phone mock-ups — SMS, Push, In-app — are centred in a wide pane and have the
 * same room. A canvas that fills its pane does not, so the gutter moves INSIDE,
 * right-aligned (`alignEnd`). When the blocks end short of the frame
 * (`contentRight`, see `ISSUE_LANE_WIDTH`), the pill keeps to that lane, clear
 * of the selection frame and its actions panel; otherwise it goes over the block.
 */
export function gutterPlacement({
  wrapperLeft,
  wrapperWidth,
  bodyRight,
  contentRight,
}: {
  wrapperLeft: number;
  wrapperWidth: number;
  bodyRight: number;
  /** Where the blocks end, when that is short of `bodyRight`. */
  contentRight?: number;
}): { left: number; maxWidth: number; inside: boolean; alignEnd: boolean; overBlock: boolean } {
  // Past the body, and past a selected block's actions panel where it pokes out of a
  // thin body padding (email with a 20px frame).
  const clearOf =
    contentRight === undefined
      ? bodyRight
      : Math.max(bodyRight, contentRight + ACTIONS_CLEARANCE - GUTTER_GAP);
  const outsideLeft = clearOf - wrapperLeft + GUTTER_GAP;
  const room = wrapperWidth - outsideLeft - GUTTER_GAP;
  if (room >= PILL_MIN_WIDTH) {
    // `room` already leaves a gap at the far edge, so a pill can never reach
    // whatever sits beyond the canvas — a sidebar, most often.
    return {
      left: outsideLeft,
      maxWidth: Math.min(PILL_MAX_WIDTH, room),
      inside: false,
      alignEnd: false,
      overBlock: false,
    };
  }

  const laneRight = bodyRight - wrapperLeft - GUTTER_GAP;
  if (contentRight !== undefined) {
    const lane = laneRight - (contentRight - wrapperLeft + ACTIONS_CLEARANCE);
    if (lane >= PILL_MIN_WIDTH) {
      const width = Math.min(PILL_MAX_WIDTH, lane);
      return {
        left: laneRight - width,
        maxWidth: width,
        inside: true,
        alignEnd: true,
        overBlock: false,
      };
    }
  }

  // End at the blocks' edge so a pill beside a selected neighbour stays off its actions panel.
  const overRight =
    contentRight === undefined ? laneRight : Math.min(laneRight, contentRight - wrapperLeft);
  const width = Math.min(PILL_MAX_WIDTH, Math.max(PILL_MIN_WIDTH, wrapperWidth - GUTTER_GAP * 2));
  return {
    left: Math.max(GUTTER_GAP, overRight - width),
    maxWidth: width,
    inside: true,
    alignEnd: true,
    overBlock: true,
  };
}

/** The top-level block holding `node` (itself or a descendant), by its `id`; -1 if none. */
export function topLevelIndexOf(
  editor: { state: { doc: ProseMirrorNode } } | null | undefined,
  node: ProseMirrorNode | null
): number {
  const id = node?.attrs?.id;
  if (!editor || !id) return -1;
  let index = -1;
  editor.state.doc.forEach((child, _offset, i) => {
    if (index !== -1) return;
    if (child.attrs.id === id) index = i;
    else
      child.descendants((inner) => {
        if (inner.attrs.id === id) index = i;
        return index === -1;
      });
  });
  return index;
}

/** Where the editor's blocks end: its box less its right padding. */
export function contentRightOf(editorDom: HTMLElement): number {
  const paddingRight = Number.parseFloat(getComputedStyle(editorDom).paddingRight) || 0;
  return editorDom.getBoundingClientRect().right - paddingRight;
}

/**
 * Where the one summary pill goes: level with the first line of the box, at the
 * position that line holds when the box is scrolled to the top.
 *
 * `restTop` is the first block's own rect plus the scroller's `scrollTop`, both
 * relative to the gutter wrapper — never an offsetTop chain, because in Studio
 * the wrapper's offsetParent sits ABOVE the phone bezel and the bezel between
 * them is positioned, so the two are measured from different origins.
 *
 * Measuring the SCROLLER instead and adding its padding is not enough: the SMS
 * canvas carries a 40px margin and 8px of padding on an element between the
 * scroller and the editor, and the pill drew 47px high of the text. The block's
 * own rest position is exact whatever the markup in between.
 */
export function summaryTop(restTop: number, firstLineHeight: number): number {
  return Math.round(restTop + (firstLineHeight - PILL_HEIGHT) / 2);
}

/** Where an issue sits, for the tooltip to name. */
export function issueLocation(issue: TemplateIssue, blockIndex: number): string {
  return issue.field === "title" ? "Title" : `Line ${blockIndex + 1}`;
}

/** Whether a re-measure actually moved anything, so scrolling does not re-render. */
function samePlacement(a: PlacedNote[], b: PlacedNote[]): boolean {
  return (
    a.length === b.length &&
    a.every((note, index) => {
      const other = b[index];
      return (
        note.blockIndex === other.blockIndex &&
        note.top === other.top &&
        note.left === other.left &&
        note.severity === other.severity &&
        note.issues.length === other.issues.length &&
        note.issues[0]?.message === other.issues[0]?.message
      );
    })
  );
}

/** An issue with the block it belongs to, for a list that spans the canvas. */
interface LocatedIssue {
  issue: TemplateIssue;
  blockIndex: number;
}

/** Errors first, then warnings, each group in document order. */
export function orderedForList(
  notes: { blockIndex: number; issues: TemplateIssue[] }[]
): LocatedIssue[] {
  const located = notes.flatMap((note) =>
    note.issues.map((issue) => ({ issue, blockIndex: note.blockIndex }))
  );
  return [
    ...located.filter((entry) => entry.issue.severity === "blocking"),
    ...located.filter((entry) => entry.issue.severity !== "blocking"),
  ];
}

const IssueList = ({
  entries,
  onGo,
  onHover,
  located = true,
}: {
  entries: LocatedIssue[];
  /** Takes the author to the entry's input; absent where the pill itself does. */
  onGo?: (entry: LocatedIssue) => void;
  /** Off in the per-block list, where every entry is that one block. */
  located?: boolean;
  onHover?: (entry: LocatedIssue | null) => void;
}) => {
  const scrolls = entries.length > TOOLTIP_SCROLL_AFTER;
  const { label } = pillSummary(entries.map((entry) => entry.issue));

  return (
    <div className="courier-flex courier-flex-col courier-text-left">
      {scrolls && (
        // The counts stay in view while the list is scrolled past them.
        <div className="courier-sticky courier-top-0 courier-z-10 courier-bg-popover courier-pb-1 courier-text-xs courier-font-semibold">
          {label}
        </div>
      )}
      <div
        className={cn(
          "courier-flex courier-flex-col courier-gap-2 courier-py-1",
          scrolls && "courier-max-h-[280px] courier-overflow-y-auto"
        )}
      >
        {entries.map(({ issue, blockIndex }, index) => {
          const { Icon, label: severityLabel, tone } = SEVERITY[issue.severity];
          const body = (
            <>
              <span className="courier-flex courier-items-center courier-gap-1.5 courier-text-xs courier-font-medium">
                <Icon size={12} className={cn("courier-shrink-0", tone)} />
                {severityLabel}
                {onGo && located && (
                  <span className="courier-font-normal courier-text-muted-foreground">
                    · {issueLocation(issue, blockIndex)}
                  </span>
                )}
              </span>
              {/* Indented past the icon, so the text lines up under the label. */}
              <span className="courier-pl-[18px] courier-text-xs courier-font-normal courier-text-muted-foreground">
                {issue.message}
              </span>
              {issue.raw && (
                <span className="courier-pl-[18px] courier-text-[11px] courier-font-mono courier-font-normal courier-break-all courier-text-muted-foreground">
                  {issue.raw}
                </span>
              )}
            </>
          );

          return onGo ? (
            <button
              key={`${issue.code}-${index}`}
              type="button"
              data-testid="canvas-issue-entry"
              onMouseEnter={() => onHover?.({ issue, blockIndex })}
              onMouseLeave={() => onHover?.(null)}
              onClick={() => onGo({ issue, blockIndex })}
              className="courier-flex courier-flex-col courier-gap-0.5 courier--mx-1.5 courier-px-1.5 courier-py-1 courier-rounded-md courier-text-left hover:courier-bg-secondary"
            >
              {body}
            </button>
          ) : (
            <div
              key={`${issue.code}-${index}`}
              className="courier-flex courier-flex-col courier-gap-0.5"
            >
              {body}
            </div>
          );
        })}
      </div>
    </div>
  );
};

/**
 * What is scrolled out of sight, at the edge it went out of.
 *
 * Without this the count on screen disagrees with the host's, and an author
 * scrolling a canvas cannot tell whether the blocks below it are clean. The
 * summary mode has no need of it: its one pill counts the whole box.
 */
const EdgeCount = ({
  count,
  direction,
  top,
  left,
}: {
  count: number;
  direction: "above" | "below";
  top: number;
  left: number;
}) => (
  <div
    data-testid={`canvas-issue-edge-${direction}`}
    className={cn(
      "courier-absolute courier-inline-flex courier-items-center courier-gap-1 courier-h-6 courier-px-2",
      "courier-rounded-md courier-border courier-border-border courier-bg-popover courier-shadow-sm",
      "courier-text-xs courier-leading-4 courier-font-medium courier-text-muted-foreground",
      "courier-pointer-events-none"
    )}
    style={{ top, left }}
  >
    {direction === "above" ? "↑" : "↓"} {count} {count === 1 ? "issue" : "issues"}
  </div>
);

/**
 * One pill for a canvas that is a single text box.
 *
 * SMS and Push are one box the author reads as a whole, so a pill per block
 * reads as more wrong than it is. This one carries the counts, sits outside the
 * scroller so it does not move with the text, and lists every issue with the
 * line it is on.
 */
const SummaryPill = ({
  top,
  left,
  maxWidth,
  entries,
  onGo,
  onHover,
}: {
  top: number;
  left: number;
  maxWidth: number;
  entries: LocatedIssue[];
  onGo: (entry: LocatedIssue) => void;
  onHover: (entry: LocatedIssue | null) => void;
}) => {
  const issues = entries.map((entry) => entry.issue);
  const severity: TemplateIssueSeverity = issues.some((issue) => issue.severity === "blocking")
    ? "blocking"
    : "warning";
  const firstError = entries.find((entry) => entry.issue.severity === "blocking") ?? entries[0];

  return (
    <div
      data-testid="canvas-issue-anchor"
      className="courier-absolute courier-pointer-events-none"
      style={{ top, left, maxWidth }}
    >
      <Tooltip
        title={<IssueList entries={entries} onGo={onGo} onHover={onHover} />}
        tippyOptions={{
          placement: "bottom-end",
          popperOptions: {
            modifiers: [{ name: "flip", options: { fallbackPlacements: ["top-end"] } }],
          },
          offset: [0, 6],
          maxWidth: 320,
          interactive: true,
        }}
      >
        <button
          type="button"
          data-testid="canvas-issue-summary"
          data-severity={severity}
          aria-label={pillAriaLabel(issues)}
          onClick={() => onGo(firstError)}
          className={PILL_CLASSES}
        >
          <PillContent issues={issues} severity={severity} />
        </button>
      </Tooltip>
    </div>
  );
};

export interface CanvasIssueGutterProps {
  /** The channel on screen; issues for any other one are the host's to list. */
  channel: string;
  /**
   * `blocks` draws a pill per block. `summary` draws ONE pill for the whole
   * canvas, outside the scroller so it does not move as the box scrolls —
   * which is what SMS and Push want, their canvas being a single text box.
   */
  mode?: "blocks" | "summary";
  /** Off in preview and read-only, where Preview & Test reports failures itself. */
  enabled?: boolean;
  /** Extra classes on the wrapper, for a host placing it in its own layout. */
  className?: string;
  /** Inline styles on the wrapper, for the same reason. */
  style?: React.CSSProperties;
}

/**
 * Handlebars issues drawn in the right gutter, level with the block they are
 * about.
 *
 * The notes are positioned rather than laid out, so the email body keeps the
 * width it renders at — a gutter that took space would move every block the
 * author is judging. Everything the canvas cannot place (another channel, a
 * locale, a `raw` field, the subject) stays with the host's own list;
 * `issuesWithoutCanvasHome` is what tells it which those are.
 *
 * Mounting it in a layout of your own takes two things. It fills its nearest
 * POSITIONED ancestor (`inset-0`), so that ancestor has to be the element that
 * spans the canvas area — the one wrapping the email body with room to its
 * right, `EmailEditorContainer` here — or the notes are clipped to whatever
 * smaller box it finds. And it reads the editor from `templateEditorAtom`,
 * which `EmailEditor` sets itself, so it works beside any mounting of that
 * editor without being handed one.
 */
export const CanvasIssueGutter = ({
  channel,
  mode = "blocks",
  enabled = true,
  className,
  style,
}: CanvasIssueGutterProps) => {
  const editor = useAtomValue(templateEditorAtom);
  const content = useAtomValue(templateEditorContentAtom);
  const issues = useTemplateIssues();
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const [notes, setNotes] = useState<PlacedNote[]>([]);
  const [height, setHeight] = useState<number | undefined>(undefined);
  const [maxWidth, setMaxWidth] = useState<number>(PILL_MAX_WIDTH);
  const [alignEnd, setAlignEnd] = useState(false);
  const [overBlock, setOverBlock] = useState(false);
  const selectedNode = useAtomValue(selectedNodeAtom);
  const setPlaced = useSetAtom(placedCanvasIssuesAtom);
  const [windowRect, setWindowRect] = useState<{ top: number; bottom: number } | undefined>(
    undefined
  );
  const [summary, setSummary] = useState<{ top: number; left: number } | undefined>(undefined);

  const place = useCallback(() => {
    const wrapper = wrapperRef.current;
    if (!enabled || !editor || !wrapper) {
      setNotes([]);
      setPlaced({ channel, keys: [] });
      return;
    }

    // Measured without the overlay: it is sized to the scroll height, so it would
    // otherwise keep that height after the content shrinks, and the canvas
    // scrolls through empty space.
    const host = wrapper.offsetParent as HTMLElement | null;
    const display = wrapper.style.display;
    wrapper.style.display = "none";
    setHeight(gutterHeight(host));
    wrapper.style.display = display;

    const blocks = canvasIssuesByBlock(
      issues,
      channel,
      canvasBlockIndexByElement(content, channel)
    );
    if (!blocks.length) {
      setNotes([]);
      setPlaced({ channel, keys: [] });
      return;
    }

    const wrapperBox = wrapper.getBoundingClientRect();
    const body = editor.view.dom as HTMLElement;
    const bodyBox = bodyEdgeElement(body).getBoundingClientRect();
    const placement = gutterPlacement({
      wrapperLeft: wrapperBox.left,
      wrapperWidth: wrapperBox.width,
      bodyRight: bodyBox.right,
      // Summary mode (SMS, Push) has no actions panel to keep clear of.
      contentRight: mode === "blocks" ? contentRightOf(body) : undefined,
    });
    const left = placement.left;
    setMaxWidth(placement.maxWidth);
    setAlignEnd(placement.alignEnd);
    setOverBlock(placement.overBlock);

    const placed = blocks.flatMap((block) => {
      // The document's top-level nodes are the blocks, in order.
      const element = body.children[block.blockIndex] as HTMLElement | undefined;
      if (!element) return [];
      const box = element.getBoundingClientRect();
      // Both rects are read in the same frame, so the difference is the same at
      // any scroll position — and the overlay scrolls with the content.
      const blockTop = box.top - wrapperBox.top;
      return [
        {
          ...block,
          top: pillTop(element, blockTop),
          left,
          blockTop,
          blockBottom: blockTop + box.height,
        },
      ];
    });
    setNotes((current) => (samePlacement(current, placed) ? current : placed));
    // What was really drawn, for a host listing everything else. A block whose
    // element the canvas never drew is absent from this, so the host lists it.
    setPlaced({
      channel,
      keys: placed.flatMap((block) => block.issues.map(canvasIssueKey)),
    });

    // A canvas of its own that scrolls — the phone mock-ups do — clips its
    // content, and a pill drawn against a clipped block floats over whatever is
    // below the frame. Those are counted at the edge instead, so the total
    // still adds up.
    // The canvas's own scroller, found from the editor rather than from the
    // overlay: the gutter hangs off a wrapper outside the phone frame, so
    // walking up from it finds Studio's page pane instead of the bezel's box.
    const scroller = scrollParentOf(body) ?? scrollParentOf(wrapper);
    if (!scroller) {
      setWindowRect(undefined);
      setSummary(
        mode === "summary" && placed.length
          ? { top: placed[0].top, left: placement.left }
          : undefined
      );
      return;
    }
    const scrollBox = scroller.getBoundingClientRect();
    setWindowRect({
      top: scrollBox.top - wrapperBox.top,
      bottom: scrollBox.bottom - wrapperBox.top,
    });

    // One pill for the whole box, level with its first line and OUTSIDE the
    // scroller, so it stays put as the box scrolls.
    if (mode === "summary" && placed.length) {
      // The first block drawn: WhatsApp hides its header line when the header is an image.
      const first = Array.from(body.children).find(
        (child) => getComputedStyle(child).display !== "none"
      ) as HTMLElement | undefined;
      const lineHeight = first ? Number.parseFloat(getComputedStyle(first).lineHeight) : NaN;
      const firstLine = Number.isFinite(lineHeight) && lineHeight > 0 ? lineHeight : PILL_HEIGHT;
      // Where the first block sits with the box scrolled to the top. Adding
      // `scrollTop` back is what makes it independent of the current scroll.
      const restTop = first
        ? first.getBoundingClientRect().top + scroller.scrollTop - wrapperBox.top
        : scrollBox.top - wrapperBox.top;
      setSummary({ top: summaryTop(restTop, firstLine), left: placement.left });
    } else {
      setSummary(undefined);
    }
  }, [channel, content, editor, enabled, issues, mode, setPlaced]);

  useLayoutEffect(place, [place]);

  useEffect(() => {
    if (!enabled || !editor) return;
    // A note is level with a block, so anything that moves one moves the note:
    // an edit, a font finishing loading, the pane being resized.
    const frame = requestAnimationFrame(place);
    editor.on("transaction", place);
    window.addEventListener("resize", place);

    const observer =
      typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(() => place());
    observer?.observe(editor.view.dom);
    if (wrapperRef.current) observer?.observe(wrapperRef.current);

    // The canvas grows as blocks are added, and the overlay has to grow with it.
    const host = wrapperRef.current?.offsetParent as HTMLElement | null;
    host?.addEventListener("scroll", place, { passive: true });
    if (host) observer?.observe(host);

    return () => {
      cancelAnimationFrame(frame);
      editor.off("transaction", place);
      window.removeEventListener("resize", place);
      host?.removeEventListener("scroll", place);
      observer?.disconnect();
    };
  }, [editor, enabled, place]);

  // Only while pills can show: preview, history and hosts without the gutter keep the full width.
  useLayoutEffect(() => {
    if (!enabled || !editor || editor.isDestroyed || mode !== "blocks") return;
    const edge = bodyEdgeElement(editor.view.dom as HTMLElement);
    edge.style.setProperty("--courier-issue-lane", `${ISSUE_LANE_WIDTH}px`);
    return () => {
      edge.style.removeProperty("--courier-issue-lane");
    };
  }, [editor, enabled, mode]);

  /** Mark the block itself while its pill has the pointer or the focus. */
  const markBlock = useCallback(
    (blockIndex: number, severity: TemplateIssueSeverity | null) => {
      const block = (editor?.view.dom as HTMLElement | undefined)?.children[blockIndex] as
        | HTMLElement
        | undefined;
      if (!block) return;
      if (severity) block.setAttribute("data-issue-hover", severity);
      else block.removeAttribute("data-issue-hover");
    },
    [editor]
  );

  // A click goes to the exact input the issue is fixed in (`issueTarget`).
  useIssueReveal(channel, enabled);
  const reveal = useRevealTemplateIssue();

  const edgeLeft = notes[0]?.left ?? GUTTER_GAP;
  // A pill drawn over its block would sit on the selection frame and actions panel, so
  // it steps aside while that block is selected (the header still lists the issue).
  const selectedIndex = overBlock ? topLevelIndexOf(editor, selectedNode) : -1;
  const visible = (
    windowRect
      ? notes.filter(
          (note) => note.blockBottom > windowRect.top && note.blockTop < windowRect.bottom
        )
      : notes
  ).filter((note) => note.blockIndex !== selectedIndex);

  const edges: EdgeCounts | undefined = windowRect
    ? {
        above: notes.filter((note) => note.blockBottom <= windowRect.top).length,
        below: notes.filter((note) => note.blockTop >= windowRect.bottom).length,
        aboveTop: windowRect.top + GUTTER_GAP,
        belowTop: windowRect.bottom - PILL_HEIGHT - GUTTER_GAP,
      }
    : undefined;

  if (!enabled) return null;

  return (
    <div
      ref={wrapperRef}
      data-testid="canvas-issue-gutter"
      className={cn(
        "courier-absolute courier-top-0 courier-left-0 courier-right-0 courier-pointer-events-none",
        className
      )}
      style={{ height: height ?? "100%", ...style }}
    >
      {mode === "summary" && summary && notes.length ? (
        <SummaryPill
          top={summary.top}
          left={summary.left}
          maxWidth={maxWidth}
          entries={orderedForList(notes)}
          onGo={(entry) => reveal(entry.issue)}
          onHover={(entry) => {
            if (entry) markBlock(entry.blockIndex, entry.issue.severity);
            else notes.forEach((note) => markBlock(note.blockIndex, null));
          }}
        />
      ) : null}
      {mode === "summary" ? null : edges?.above ? (
        <EdgeCount count={edges.above} direction="above" top={edges.aboveTop} left={edgeLeft} />
      ) : null}
      {mode === "summary" ? null : edges?.below ? (
        <EdgeCount count={edges.below} direction="below" top={edges.belowTop} left={edgeLeft} />
      ) : null}
      {(mode === "summary" ? [] : visible).map((note) => {
        return (
          // The pill is placed by THIS div, not by the one the tooltip wraps.
          // `Tooltip` anchors Tippy to a span it puts around its child, and a
          // span around an absolutely positioned child collapses to nothing at
          // the overlay's origin — which is where every tooltip opened.
          <div
            key={note.blockIndex}
            data-testid="canvas-issue-anchor"
            className={cn(
              "courier-absolute courier-pointer-events-none",
              // Inside the canvas the pill hugs the right edge of its lane. Not flex: that
              // would size Tooltip's span to the pill's content and let a long one overflow
              // left over the block; inline, the pill's `max-w-full` is the lane's width.
              alignEnd && "courier-text-right"
            )}
            style={{
              top: note.top,
              left: note.left,
              maxWidth,
              width: alignEnd ? maxWidth : undefined,
            }}
          >
            <Tooltip
              title={
                <IssueList
                  entries={note.issues.map((issue) => ({ issue, blockIndex: note.blockIndex }))}
                  onGo={note.issues.length > 1 ? (entry) => reveal(entry.issue) : undefined}
                  located={false}
                />
              }
              tippyOptions={{
                // Below and to the right: "left" put the tooltip over the very
                // block the author is being told about.
                placement: "bottom-end",
                popperOptions: {
                  modifiers: [
                    {
                      name: "flip",
                      options: {
                        fallbackPlacements: alignEnd ? ["top-end"] : ["top-end", "left-start"],
                      },
                    },
                  ],
                },
                offset: [0, 6],
                // In a lane, no wider than the lane, so it never covers the block's actions panel.
                maxWidth: alignEnd ? maxWidth : 320,
                // So a snippet can be selected and copied.
                interactive: true,
              }}
            >
              <button
                type="button"
                data-testid="canvas-issue-note"
                data-severity={note.severity}
                aria-label={pillAriaLabel(note.issues)}
                onMouseEnter={() => markBlock(note.blockIndex, note.severity)}
                onMouseLeave={() => markBlock(note.blockIndex, null)}
                onFocus={() => markBlock(note.blockIndex, note.severity)}
                onBlur={() => markBlock(note.blockIndex, null)}
                onClick={() => reveal(note.issues[0])}
                className={PILL_CLASSES}
              >
                <PillContent issues={note.issues} severity={note.severity} />
              </button>
            </Tooltip>
          </div>
        );
      })}
    </div>
  );
};
