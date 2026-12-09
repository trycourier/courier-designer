/**
 * Helpers for the CSS-valued Elemental properties (`font_size`, `line_height`,
 * document `padding`).
 *
 * The backend validates these at save/render time and silently drops anything
 * that doesn't match — see `api/send/validation/schema/css-values.ts` in the
 * backend repo. The regexes here mirror that contract so the designer never
 * writes a value the renderer will throw away:
 *
 *   font_size    px only                        "18px"
 *   line_height  px or unitless multiplier      "24px" | "1.5"
 *   padding      1-4 space-separated lengths,   "8px 30px" | "0 30px"
 *                each a bare 0 or a px value
 *
 * Internally the designer stores font size / line height as plain px numbers,
 * because every editor control for them is a px number input. A unitless
 * `line_height` coming from an API-authored template is therefore resolved
 * against the effective font size on import (see `lineHeightToPx`).
 */

/** px only — matches the backend CSS_PX_REGEX. */
export const CSS_PX_REGEX = /^\s*\d+(\.\d+)?px\s*$/;

/** px length or unitless multiplier — matches the backend CSS_LINE_HEIGHT_REGEX. */
export const CSS_LINE_HEIGHT_REGEX = /^\s*\d+(\.\d+)?(px)?\s*$/;

const CSS_PADDING_LENGTH = "(0|\\d+(\\.\\d+)?px)";
/** 1-4 space-separated lengths, each a bare `0` or a px value. */
export const CSS_PADDING_REGEX = new RegExp(
  `^\\s*${CSS_PADDING_LENGTH}(\\s+${CSS_PADDING_LENGTH}){0,3}\\s*$`
);

/**
 * Parse an Elemental px value (e.g. "18px") into a number.
 * Returns undefined for anything the backend would reject.
 */
export const parsePxValue = (value?: string | null): number | undefined => {
  if (typeof value !== "string" || !CSS_PX_REGEX.test(value)) return undefined;
  const parsed = parseFloat(value);
  return Number.isFinite(parsed) ? parsed : undefined;
};

/**
 * Largest value we serialize. 10,000px is already two orders of magnitude past
 * any real type size or body inset, so anything above it is a typo or a bad
 * import rather than an intent — and rejecting it is safer than writing a value
 * that renders as an unusable wall of text.
 *
 * A ceiling is needed at all because serialization is not total: past 1e21
 * JavaScript switches to exponential notation (`${1e21}` is `"1e+21"`), which
 * fails CSS_PX_REGEX and would be dropped at render time with no feedback. This
 * limit sits far below that, so the exponential case can never be reached.
 */
const MAX_PX_VALUE = 10_000;

/** Serialize a px number back to Elemental form. Drops non-positive/invalid input. */
export const formatPxValue = (value?: number | null): string | undefined => {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) return undefined;
  if (value > MAX_PX_VALUE) return undefined;
  return `${value}px`;
};

/**
 * Resolve an Elemental `line_height` to px.
 *
 * A unitless multiplier is only meaningful relative to a font size, so it is
 * multiplied by `effectiveFontSize` (the block's own `font_size` when set,
 * otherwise the tier preset). Keeps the editor's px control honest and
 * round-trips as px, which is also what the renderer prefers — Outlook
 * mishandles unitless line-heights.
 */
export const lineHeightToPx = (
  value: string | undefined | null,
  effectiveFontSize: number
): number | undefined => {
  if (typeof value !== "string" || !CSS_LINE_HEIGHT_REGEX.test(value)) return undefined;
  const parsed = parseFloat(value);
  if (!Number.isFinite(parsed) || parsed <= 0) return undefined;
  if (value.includes("px")) return parsed;
  return Math.round(parsed * effectiveFontSize);
};

export interface PaddingSides {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

/**
 * Expand a CSS padding shorthand into its four sides, following the standard
 * 1/2/3/4-value rules. Returns undefined when the value isn't a shorthand the
 * backend accepts.
 */
export const parsePaddingShorthand = (value?: string | null): PaddingSides | undefined => {
  if (typeof value !== "string" || !CSS_PADDING_REGEX.test(value)) return undefined;

  const parts = value.trim().split(/\s+/).map(parseFloat);
  if (parts.some((n) => !Number.isFinite(n))) return undefined;

  switch (parts.length) {
    case 1:
      return { top: parts[0], right: parts[0], bottom: parts[0], left: parts[0] };
    case 2:
      return { top: parts[0], right: parts[1], bottom: parts[0], left: parts[1] };
    case 3:
      return { top: parts[0], right: parts[1], bottom: parts[2], left: parts[1] };
    default:
      return { top: parts[0], right: parts[1], bottom: parts[2], left: parts[3] };
  }
};

/**
 * Collapse a padding shorthand to the vertical/horizontal pair the simplified
 * Frame control exposes. Asymmetric 3/4-value shorthands (authored via API or
 * the advanced view) fall back to their top/left sides for display.
 */
export const paddingShorthandToVH = (
  value?: string | null
): { vertical: number; horizontal: number } | undefined => {
  const sides = parsePaddingShorthand(value);
  if (!sides) return undefined;
  return { vertical: sides.top, horizontal: sides.left };
};

/**
 * The brand-level padding refs a template's Frame can carry, one per axis. The
 * renderer resolves them from `settings.email.padding` and falls back to 20px on
 * each axis when the brand sets none, so a ref always resolves — which is why
 * the write schema accepts them and why linking cannot produce an unrenderable
 * padding.
 */
export const BRAND_PADDING_VERTICAL_REF = "{brand.email.padding.vertical}";
export const BRAND_PADDING_HORIZONTAL_REF = "{brand.email.padding.horizontal}";

/**
 * Only the HORIZONTAL axis can follow the brand: the brand padding exists to
 * align the body gutter with the header/footer chrome, while the vertical inset
 * stays the template's own spacing decision. So a linked Frame stores a literal
 * vertical next to a horizontal ref, which the renderer resolves per token.
 */
export const formatPaddingWithBrandHorizontal = (verticalPx: number): string =>
  `${verticalPx}px ${BRAND_PADDING_HORIZONTAL_REF}`;

/** The horizontal token of a Frame `padding`, or undefined when there is none. */
const horizontalToken = (value?: string | null): string | undefined => {
  if (typeof value !== "string" || !value.trim()) return undefined;
  const tokens = value.trim().split(/\s+/);
  if (tokens.length > 4) return undefined;
  return tokens.length === 1 ? tokens[0] : tokens[1];
};

/** True when the Frame's horizontal inset follows the brand. */
export const isBrandLinkedPadding = (value?: string | null): boolean =>
  horizontalToken(value) === BRAND_PADDING_HORIZONTAL_REF;

/** The brand's own resolved inset, in px, that the refs above stand for. */
export interface BrandPaddingVH {
  vertical: number;
  horizontal: number;
}

/** The renderer's per-axis fallback for an unset brand padding. */
export const BRAND_PADDING_FALLBACK = 20;

/**
 * What the brand refs resolve to. Mirrors the renderer: an unset brand padding
 * is 20px on each axis, so a linked Frame previews the inset the email actually
 * gets. `isSet` distinguishes that fallback from a real brand value — only a
 * brand that sets one gets new templates linked to it.
 */
export const resolveBrandPaddingVH = (
  padding?: string | null
): BrandPaddingVH & { isSet: boolean } => {
  const sides = parsePaddingShorthand(padding);
  if (!sides) {
    return {
      vertical: BRAND_PADDING_FALLBACK,
      horizontal: BRAND_PADDING_FALLBACK,
      isSet: false,
    };
  }
  return { vertical: sides.top, horizontal: sides.left, isSet: true };
};

const resolvePaddingToken = (token: string, brand: BrandPaddingVH): number | undefined => {
  if (token === BRAND_PADDING_VERTICAL_REF) return brand.vertical;
  if (token === BRAND_PADDING_HORIZONTAL_REF) return brand.horizontal;
  if (!new RegExp(`^${CSS_PADDING_LENGTH}$`).test(token)) return undefined;
  const parsed = parseFloat(token);
  return Number.isFinite(parsed) ? parsed : undefined;
};

/**
 * Collapse a Frame `padding` to the vertical/horizontal pair the control shows,
 * resolving `{brand.email.padding.*}` refs against the brand's own inset. Each
 * token resolves independently, so an API-authored mix of a literal and a ref
 * displays as the values it will actually render with.
 *
 * Returns undefined when any token is neither a length nor a known ref — an
 * unresolvable ref makes the renderer drop the whole padding, so the caller
 * must fall back to the renderer's default rather than show a partial value.
 */
export const resolvePaddingVH = (
  value: string | null | undefined,
  brand: BrandPaddingVH
): BrandPaddingVH | undefined => {
  if (typeof value !== "string" || !value.trim()) return undefined;

  const tokens = value.trim().split(/\s+/);
  if (tokens.length > 4) return undefined;

  const resolved = tokens.map((token) => resolvePaddingToken(token, brand));
  if (resolved.some((side) => side === undefined)) return undefined;
  const sides = resolved as number[];

  // 1-value covers both axes; every longer form puts vertical first and
  // horizontal second, matching `parsePaddingShorthand`'s top/left collapse.
  return sides.length === 1
    ? { vertical: sides[0], horizontal: sides[0] }
    : { vertical: sides[0], horizontal: sides[1] };
};

/** Build the `vertical horizontal` shorthand the Frame control writes. */
export const formatPaddingVH = (vertical: number, horizontal: number): string => {
  const clamp = (n: number) => Math.min(MAX_PX_VALUE, Math.max(0, Number.isFinite(n) ? n : 0));
  return `${clamp(vertical)}px ${clamp(horizontal)}px`;
};

const HEX_COLOR_REGEX = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;
const RGB_COLOR_REGEX =
  /^rgba?\(\s*(\d+\.?\d*%?)\s*,\s*(\d+\.?\d*%?)\s*,\s*(\d+\.?\d*%?)(\s*,\s*(\d+\.?\d*%?))?\s*\)$/i;
const HSL_COLOR_REGEX =
  /^hsla?\(\s*(\d+\.?\d*)(deg|grad|rad|turn)?\s*,?\s*(\d+\.?\d*)%\s*,?\s*(\d+\.?\d*)%(\s*,?\s*\/?\s*(\d+\.?\d*%?))?\s*\)$/i;
/** A bare keyword such as `yellow` or `transparent`: letters and hyphens only. */
const COLOR_KEYWORD_REGEX = /^[a-z]+(-[a-z]+)*$/i;

/**
 * A single literal CSS color: hex, rgb()/rgba(), hsl()/hsla() or a keyword.
 *
 * These are the forms Courier's email rendering accepts for a string run's
 * `background_color`, which ends up in a `style` attribute. This check is a little
 * looser: any letters-only word passes rather than only the CSS named colors,
 * and there is no length cap. Both are equally safe to put in a style (no `;`,
 * quotes or `url(`); a word the renderer doesn't know is simply not drawn. Brand refs such as
 * `{brand.colors.primary}` do not pass: the renderer doesn't resolve them here.
 */
export const isCssColor = (value: unknown): value is string => {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  return (
    HEX_COLOR_REGEX.test(trimmed) ||
    RGB_COLOR_REGEX.test(trimmed) ||
    HSL_COLOR_REGEX.test(trimmed) ||
    COLOR_KEYWORD_REGEX.test(trimmed)
  );
};

/** `transparent`, or an rgba()/hsla() whose alpha is zero: a color that paints nothing. */
export const isTransparentColor = (value: string): boolean => {
  const v = value.trim().toLowerCase();
  if (v === "transparent") return true;
  const alpha = v.match(/^(?:rgba|hsla)\(.*[,/]\s*(\d*\.?\d+)(%?)\s*\)$/);
  return !!alpha && parseFloat(alpha[1]) === 0;
};
