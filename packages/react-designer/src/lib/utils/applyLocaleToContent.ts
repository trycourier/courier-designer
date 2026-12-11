import type { ElementalContent } from "@/types/elemental.types";

const LIST_ITEM_TEXT_TYPES = new Set(["string", "link"]);

/**
 * A list item holds its text in `elements`, but Studio stores an unformatted
 * translation as a `content` string on the locale. Mirror the send
 * (interpolate-locales.ts, C-23496): put the translation where the first text
 * child was, drop the other text children, and keep every other child (inline
 * images, nested sub-lists) in order. Setting `content` alone isn't enough,
 * because convertElementalToTiptap reads a list item's `elements` first.
 */
function localizeListItemContent(elements: unknown[] | undefined, translation: string): unknown[] {
  const next: unknown[] = [];
  let placed = false;
  for (const child of elements ?? []) {
    const type = (child as { type?: string } | null)?.type;
    if (!type || !LIST_ITEM_TEXT_TYPES.has(type)) {
      next.push(child);
    } else if (!placed) {
      next.push({ type: "string", content: translation });
      placed = true;
    }
  }
  if (!placed) next.unshift({ type: "string", content: translation });
  return next;
}

/**
 * Apply locale translations to content for preview rendering.
 * Replaces source-locale fields (content, elements, title, href, raw) with
 * the values stored under `node.locales[localeCode]`. A list item's plain
 * `content` translation replaces its text children instead; see
 * `localizeListItemContent`.
 */
export function applyLocaleToContent(
  content: ElementalContent | null | undefined,
  localeCode: string
): ElementalContent | null {
  if (!content) return null;

  // Use Record to handle the union type — not all node types have all fields
  function applyToNode(node: Record<string, unknown>): Record<string, unknown> {
    if (!node || typeof node !== "object") return node;

    const result = { ...node };

    const locales = result.locales as Record<string, Record<string, unknown>> | undefined;
    if (locales && locales[localeCode]) {
      const localeData = locales[localeCode];
      if (
        result.type === "list-item" &&
        Array.isArray(result.elements) &&
        localeData.elements === undefined &&
        typeof localeData.content === "string"
      ) {
        result.elements = localizeListItemContent(result.elements, localeData.content);
      } else if (localeData.content !== undefined) {
        result.content = localeData.content;
      }
      if (localeData.elements !== undefined) {
        result.elements = localeData.elements;
        // When locale provides rich-text elements, remove plain-text content so
        // convertElementalToTiptap uses elements: for a text node it checks
        // "content" first. (A list item is the reverse: it reads "elements" first.)
        if (localeData.content === undefined) delete result.content;
      }
      if (localeData.title !== undefined) result.title = localeData.title;
      if (localeData.href !== undefined) result.href = localeData.href;
      // Swapped in whole, as the send does (interpolate-locales.ts): a
      // translation without `transformers` sends its braces unrendered.
      if (localeData.raw !== undefined && "raw" in result) result.raw = localeData.raw;
    }

    if (Array.isArray(result.elements)) {
      result.elements = result.elements.map(applyToNode);
    }
    if (Array.isArray(result.channels)) {
      result.channels = result.channels.map(applyToNode);
    }

    return result;
  }

  const localized = { ...content };
  if (Array.isArray(localized.elements)) {
    localized.elements = localized.elements.map(
      (el) => applyToNode(el as unknown as Record<string, unknown>) as unknown as typeof el
    );
  }
  return localized;
}
