import { isBrandColorRef } from "@/lib/utils/brandColors";
import { compositeOver, contrastRatio, parseCssColor, type Rgba } from "@/lib/utils/colorContrast";
import type { TemplateIssue } from "./templateIssues";

/**
 * The lowest contrast a coloured text run may have before it warns: WCAG's
 * minimum for large text. WCAG AA asks 4.5:1 for normal-size text.
 */
export const MIN_TEXT_CONTRAST = 3;

/**
 * Button labels are not judged yet: the docs' own product-card example (a
 * `#4CAF50` fill under the default white label) is 2.8:1 and would warn.
 */
export const JUDGE_BUTTON_LABELS = false;

/** What sits under the body when a template leaves it unset, as the canvas draws it. */
const DEFAULT_CONTENT_BODY_COLOR = "#ffffff";
const DEFAULT_EMAIL_BACKGROUND_COLOR = "#F5F5F5";

export interface ContrastOptions {
  /** Brand refs (`{brand.colors.primary}`, `{brand.email.*}`) to hex, as `brandColorMapAtom` holds them. */
  brandColors?: Record<string, string>;
  judgeButtonLabels?: boolean;
}

type Node = Record<string, unknown>;

/** A stored colour as RGBA; null when it is a variable, an unknown brand ref or not a colour. */
function resolveColor(value: string, brandColors: Record<string, string>): Rgba | null {
  if (value.includes("{{")) return null;
  if (isBrandColorRef(value)) {
    const hex = brandColors[value];
    return hex ? parseCssColor(hex) : null;
  }
  return parseCssColor(value);
}

/**
 * The colour actually behind a run: the innermost opaque layer, with any
 * translucent ones above it blended in. Layers are listed outermost first;
 * an unset one is skipped. Null when an unreadable layer would show through.
 */
function resolveBackground(
  layers: (string | undefined)[],
  brandColors: Record<string, string>
): Rgba | null {
  const above: Rgba[] = [];
  for (let index = layers.length - 1; index >= 0; index--) {
    const value = layers[index];
    if (typeof value !== "string" || !value.trim()) continue;
    const color = resolveColor(value, brandColors);
    if (!color) return null;
    if (color.a >= 1)
      return above.reduceRight((under, layer) => compositeOver(layer, under), color);
    above.push(color);
  }
  return null;
}

const stringOf = (value: unknown): string | undefined =>
  typeof value === "string" ? value : undefined;

/** "2.4" for 2.49: never rounds up past the threshold it failed. */
const formatRatio = (ratio: number) => (Math.floor(ratio * 10) / 10).toFixed(1);

interface Walk {
  elementIndex: number;
  path: number[];
  layers: (string | undefined)[];
}

/**
 * Coloured text in an email whose contrast against what is behind it is below
 * `MIN_TEXT_CONTRAST`. Judges each run on its own, against the nearest real
 * background (the run's own, its block's, a column's, the content body, the
 * email background). A colour it can't read (a variable, an unknown brand ref)
 * is skipped, never guessed. Text with no colour of its own is not judged.
 */
export function lowContrastIssues(
  channelRecord: Node,
  channel: string,
  options: ContrastOptions = {}
): TemplateIssue[] {
  const brandColors = options.brandColors ?? {};
  const judgeButtons = options.judgeButtonLabels ?? JUDGE_BUTTON_LABELS;
  const out: TemplateIssue[] = [];
  const occurrences = new Map<number, number>();

  const report = (at: Walk, raw: string, ratio: number, subject: "text" | "button") => {
    const occurrence = occurrences.get(at.elementIndex) ?? 0;
    occurrences.set(at.elementIndex, occurrence + 1);
    out.push({
      severity: "warning",
      code: "low-contrast-text",
      message:
        subject === "button"
          ? `Low contrast (${formatRatio(ratio)}:1): this button's label may be hard to read on its color.`
          : `Low contrast (${formatRatio(ratio)}:1): this text may be hard to read on its background.`,
      channel,
      field: "color",
      elementIndex: at.elementIndex,
      ...(at.path.length ? { path: at.path } : {}),
      raw,
      occurrence,
    });
  };

  const judge = (color: string, layers: (string | undefined)[]) => {
    const foreground = resolveColor(color, brandColors);
    const background = resolveBackground(layers, brandColors);
    if (!foreground || !background) return undefined;
    const ratio = contrastRatio(foreground, background);
    return ratio < MIN_TEXT_CONTRAST ? ratio : undefined;
  };

  /** A block's text runs; neighbours with the same colours are one run. */
  const judgeRuns = (at: Walk, runs: unknown[], layers: (string | undefined)[]) => {
    let previous: string | undefined;
    for (const run of runs) {
      const part = run as Node | null;
      const isText = part?.type === "string" || part?.type === "link";
      const color = isText ? stringOf(part?.color) : undefined;
      const text = isText ? stringOf(part?.content) : undefined;
      if (!color || !text?.trim()) {
        previous = undefined;
        continue;
      }
      const runBackground = stringOf(part?.background_color) ?? stringOf(part?.highlight);
      const key = `${color}\u0000${runBackground ?? ""}`;
      if (key === previous) continue;
      previous = key;
      const ratio = judge(color, [...layers, runBackground]);
      if (ratio !== undefined) report(at, color, ratio, "text");
    }
  };

  const walk = (node: unknown, at: Walk) => {
    if (!node || typeof node !== "object" || Array.isArray(node)) return;
    const record = node as Node;
    if (record.visible === false) return;
    const layers = [...at.layers, stringOf(record.background_color)];
    const children = Array.isArray(record.elements) ? (record.elements as unknown[]) : [];

    switch (record.type) {
      case "text":
        judgeRuns(at, children, layers);
        return;
      case "list":
      case "list-item": {
        // Items' runs and nested lists, all edited in the one list block.
        judgeRuns(at, children, layers);
        children.forEach((child) => {
          const type = (child as Node | null)?.type;
          if (type === "list-item" || type === "list") walk(child, { ...at, layers });
        });
        return;
      }
      case "columns":
      case "column":
      case "group":
        children.forEach((child, index) =>
          walk(child, { ...at, path: [...at.path, index], layers })
        );
        return;
      case "action": {
        if (!judgeButtons) return;
        const style = record.style;
        const label = stringOf(record.color);
        // Only a filled button draws its label on its own colour.
        if (!label || (style !== undefined && style !== "button")) return;
        const ratio = judge(label, layers);
        if (ratio !== undefined) report(at, label, ratio, "button");
        return;
      }
      default:
        return;
    }
  };

  // Code mode sends `raw.html`, not these elements.
  const raw = channelRecord.raw as Node | undefined;
  if (typeof raw?.html === "string") return out;

  const base = [
    stringOf(channelRecord.background_color) ?? DEFAULT_EMAIL_BACKGROUND_COLOR,
    stringOf(channelRecord.content_body_color) ?? DEFAULT_CONTENT_BODY_COLOR,
  ];
  const elements = Array.isArray(channelRecord.elements) ? channelRecord.elements : [];
  elements.forEach((element, elementIndex) =>
    walk(element, { elementIndex, path: [], layers: base })
  );
  return out;
}
