import type { ElementalContent, ElementalNode } from "@/types/elemental.types";
import {
  findOutlookConditionals,
  OUTLOOK_CONDITIONALS_STRIPPED_MESSAGE,
} from "@/lib/utils/outlookConditionals";
import { rejectedVariablesIn } from "./rejectedVariables";
import { scanHandlebars } from "./scanHandlebars";
import type { HostVariableValidator } from "./variableRules";
import type {
  HandlebarsIssue,
  HandlebarsIssueCode,
  ValidateHandlebarsOptions,
} from "./validateHandlebars";
import { hasUnbalancedBlock, validateHandlebars } from "./validateHandlebars";
import { isParseableJs } from "./jsExpression";
import { isLoopPath, loopRootAllowed } from "./loopPath";
import { applyLocaleToContent } from "@/lib/utils/applyLocaleToContent";
import { lowContrastIssues } from "./contrastIssues";

/**
 * Whether an issue stops the send, or merely looks wrong.
 *
 * This tracks the RENDERER, not the editor. The editor is deliberately stricter
 * in places — `condition-arity` draws a red chip but the backend renders `""`
 * and delivers the message (C-21087) — so a host that gated on "the chip is
 * red" would block sends the backend accepts. Gate on `severity`, never on
 * `code`: a code added later arrives with a severity and the gate keeps working.
 */
export type TemplateIssueSeverity = "blocking" | "warning";

/**
 * Measured against real sends of the 87-case matrix, not inferred:
 * - parse errors take the whole template, every channel with it
 * - `Missing helper: "frobnicate"` is undeliverable
 * - `condition` rejects an unknown operator outright
 * - `filter` throws `Invalid Operator` and the message never renders
 * - an unterminated mustache is `Expecting 'ID', got 'INVALID'`, no output at all
 * Re-measured 2026-09-28: `condition` short of operands kills the send too.
 */
const SEVERITY_BY_CODE: Record<HandlebarsIssueCode, TemplateIssueSeverity> = {
  unterminated: "blocking",
  "unknown-helper": "blocking",
  "unclosed-block": "blocking",
  "unexpected-close": "blocking",
  "mismatched-close": "blocking",
  "bad-condition-operator": "blocking",
  "bad-filter-operator": "blocking",
  // Per-occurrence, which the issue carries in `sendSeverity`: the renderer's
  // assertion counts the options hash, so nothing or one operand throws while
  // two comes out false and delivers.
  "condition-arity": "warning",
  "split-block": "blocking",
  // Verified against handlebars, not assumed: `{{if x}}` throws
  // `options.fn is not a function` and a stray `{{else}}` is a parse error.
  "inline-block-helper": "blocking",
  "unexpected-else": "blocking",
  // Both verified against handlebars: a bare operator is a parse error, and
  // `{{#if a b}}` throws "#if requires exactly one argument".
  "bare-operator": "blocking",
  "if-arity": "blocking",
  // The backend's `range` recurses with no guard for a step of 0, so the send
  // dies with "Maximum call stack size exceeded".
  "range-step": "blocking",
  // `if` and `loop` are JavaScript the send runs; one that does not parse
  // fails every send.
  "bad-condition-expression": "blocking",
  "bad-loop-expression": "blocking",
  "loop-unknown-root": "blocking",
  // Per-occurrence: blocking only where the renderer throws on the `undefined`
  // a bare path resolves to, which the issue itself carries in `sendSeverity`.
  "unscoped-path": "warning",
  // The renderer compiles each field: anything the parser rejects, or a path
  // left ending in a dot, takes the whole send with it.
  "parse-error": "blocking",
  "trailing-dot": "blocking",
  // Every entry in `MINIMUM_ARGUMENTS` was measured throwing at send.
  "helper-arity": "blocking",
  // A literal the renderer rejects outright: a reserved `set` name, a search
  // it cannot compile, a date format it cannot read, a named intl format
  // nothing defines.
  "bad-literal-argument": "blocking",
  // The host's own judgement, not handlebars': the send compiles and delivers
  // an empty string where the value would be.
  "rejected-variable": "warning",
  // The send strips HTML comments today, so Outlook gets the non-Outlook branch; the
  // message still delivers everywhere.
  "outlook-conditional-stripped": "warning",
  // The send leaves the button out of the card and delivers the rest.
  "msteams-button-no-link": "warning",
  // OneSignal rejects a push with no body; FCM and APNs deliver the title alone.
  "push-empty-body": "warning",
  // Display only: the send delivers the whole title and the phone cuts it off.
  "push-long-title": "warning",
  // The provider rejects it, not the renderer, and Courier can't tell which
  // provider a send will use.
  "push-too-large": "warning",
  // Display only: the send delivers the colours as written.
  "low-contrast-text": "warning",
};

export function severityForCode(code: HandlebarsIssueCode): TemplateIssueSeverity {
  return SEVERITY_BY_CODE[code] ?? "warning";
}

/**
 * An issue's severity, honouring a per-occurrence override.
 *
 * Prefer this to `severityForCode` anywhere a whole issue is in hand: one code
 * can cover both a send that dies and one that only renders wrong.
 */
export function severityOfIssue(
  issue: Pick<HandlebarsIssue, "code" | "sendSeverity">
): TemplateIssueSeverity {
  return issue.sendSeverity ?? severityForCode(issue.code);
}

export interface TemplateIssue {
  severity: TemplateIssueSeverity;
  code: HandlebarsIssueCode;
  /** Author-facing wording, the same text the chip shows. */
  message: string;
  /** `email`, `sms`, … or `template` for content outside any channel. */
  channel: string;
  /** The elemental key the text came from: `content`, `subject`, `title`, `href`… */
  field: string;
  /**
   * Index of the top-level element within its channel, for focusing. Elemental
   * carries no node ids, so this is the most specific address available.
   * Absent for a channel's `raw` fields, which are not elements.
   */
  elementIndex?: number;
  /** The offending expression, verbatim. Empty when the issue has no span. */
  raw: string;
  /** Nth issue in that field, so a repeated mistake is separately addressable. */
  occurrence: number;
  /**
   * Offsets into the FIELD's text, when the issue maps to one occurrence.
   *
   * Locating by `raw` finds the first match, which is the wrong one whenever a
   * field repeats an expression — an unclosed `{{#if data.vip}}` gets reported
   * at an earlier, correctly closed copy. Where a text block is stored as a run
   * of string parts these are offsets into the joined run, which is the text
   * the renderer compiles.
   */
  start?: number;
  end?: number;
  /** The locale override the text came from; absent for the base content. */
  locale?: string;
  /**
   * Child indices from the top-level element down to the one the field is on,
   * when that is nested (a column's blocks). Absent at the top level.
   */
  path?: number[];
  /**
   * Which of the channel's blocks it is in, when that isn't the first. The editor shows only
   * the first, so nothing on the canvas marks this issue: a host has to list it.
   */
  block?: number;
}

/**
 * Elemental keys whose text the renderer evaluates handlebars in.
 *
 * `alt_text` is deliberately absent: verified with real sends, the backend
 * delivers it literally and an unclosed block in it does not break the send, so
 * reporting one disabled Publish and Send test for a template that sends.
 */
const TEXT_FIELDS = [
  "content",
  "title",
  "href",
  "src",
  "preheader",
  "text",
  "subject",
  "imgHref",
  "imgSrc",
] as const;

/**
 * What a host has to hand over for the variable warnings to be judged here
 * rather than only behind the chips' own atoms.
 *
 * Without either of these nothing changes: no host validator and no published
 * list means no `rejected-variable` issue, which is the behaviour every caller
 * had before.
 */
export interface TemplateIssueOptions {
  /** Flattened paths the workspace publishes, as `availableVariablesAtom` holds them. */
  availableVariables?: string[];
  /** The host's validator, as `variableValidationAtom` holds it. */
  variableValidation?: {
    validate?: HostVariableValidator;
    describeInvalid?: (name: string) => string;
  };
  /**
   * Brand colour refs to hex, as `brandColorMapAtom` holds them. Without it a
   * text colour or background set to a brand colour is not judged for contrast.
   */
  brandColors?: Record<string, string>;
}

/**
 * The host-rejected names in one field, as issues the gutter can pin.
 *
 * A warning, never blocking: the send delivers the message with an empty string
 * where the value would have been, exactly as it does for a name the host has
 * simply not published yet.
 */
/**
 * Codes that already say everything there is to say about one occurrence.
 *
 * `{{var "name"}}` under strict scope is a single problem, and both checks had
 * a line about it — `unscoped-path` naming the fix ("use `data.name`") and the
 * host's rule naming the prefixes. Two issues on one expression made a host
 * count it twice and the pill read "2 warnings".
 */
const SPEAKS_FOR_THE_OCCURRENCE = new Set<HandlebarsIssueCode>(["unscoped-path"]);

function rejectedVariableIssues(
  text: string,
  base: Omit<TemplateIssue, "severity" | "code" | "message" | "raw" | "occurrence">,
  options: TemplateIssueOptions | undefined,
  already: TemplateIssue[] = []
): TemplateIssue[] {
  const spoken = new Set(
    already.filter((issue) => SPEAKS_FOR_THE_OCCURRENCE.has(issue.code)).map((issue) => issue.start)
  );
  const validation = options?.variableValidation;
  const found = rejectedVariablesIn(text, {
    available: options?.availableVariables ?? [],
    hostValidate: validation?.validate,
  });

  return found
    .filter((hit) => !spoken.has(hit.start))
    .map((hit, index) => {
      const message =
        validation?.describeInvalid?.(hit.name) ??
        `\`${hit.name}\` is not a variable this workspace publishes.`;
      return {
        ...base,
        severity: "warning" as const,
        code: "rejected-variable",
        message: base.locale ? `${message} (${base.locale} translation)` : message,
        raw: hit.raw,
        occurrence: index,
        start: hit.start,
        end: hit.end,
      };
    });
}

function issuesInText(
  text: string,
  base: Omit<TemplateIssue, "severity" | "code" | "message" | "raw" | "occurrence">,
  options?: ValidateHandlebarsOptions
): TemplateIssue[] {
  // The channel decides which per-channel helpers exist, so it travels with the
  // text: `{{markdown x}}` renders in a Slack block and kills an email send.
  const found = validateHandlebars(text, { ...options, channel: base.channel });
  if (!found.length) return [];

  const spans = scanHandlebars(text);
  return found.map((issue, index) => {
    const span = issue.start === undefined ? undefined : spans.find((s) => s.start === issue.start);
    return {
      ...base,
      severity: severityOfIssue(issue),
      code: issue.code,
      message: base.locale ? `${issue.message} (${base.locale} translation)` : issue.message,
      // An issue that does not sit on a `{{…}}` carries its own snippet: a
      // parse failure, an opener with no closer.
      raw: issue.raw ?? span?.raw ?? "",
      occurrence: index,
      ...(issue.start === undefined ? {} : { start: issue.start }),
      ...(issue.end === undefined ? {} : { end: issue.end }),
    };
  });
}

/**
 * The only `raw` field the send interpolates.
 *
 * Verified in the backend: `get-channel-overrides.ts` copies `element.raw`
 * across and transforms only `html`, `render-templates.ts` passes a channel
 * override through without compiling it, and `evaluate-hbs.ts` evaluates only
 * `content`, `title`, `href` and `src`. A `raw.subject` therefore reaches the
 * reader exactly as written — flagging handlebars there blocked Send test for a
 * template that sends fine.
 */
const INTERPOLATED_RAW_FIELDS = new Set(["html"]);

function rawIssues(
  raw: unknown,
  base: Pick<TemplateIssue, "channel" | "elementIndex" | "locale">,
  out: TemplateIssue[],
  options?: TemplateIssueOptions
): void {
  if (!raw || typeof raw !== "object") return;
  for (const [field, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!INTERPOLATED_RAW_FIELDS.has(field)) continue;
    if (typeof value === "string" && value.includes("{{")) {
      const found = issuesInText(value, { ...base, field });
      out.push(...found);
      // Code-mode HTML is judged like the design view's text, so the same name
      // warns in both modes.
      out.push(...rejectedVariableIssues(value, { ...base, field }, options, found));
    }
  }
}

/**
 * The send swaps a locale's fields in for the base ones and compiles them on
 * their own, so a broken expression there fails every recipient in that locale.
 */
function walkLocales(
  record: Record<string, unknown>,
  channel: string,
  elementIndex: number | undefined,
  out: TemplateIssue[],
  options?: TemplateIssueOptions
): void {
  const locales = record.locales;
  if (!locales || typeof locales !== "object") return;
  for (const [locale, entry] of Object.entries(locales as Record<string, unknown>)) {
    if (!entry || typeof entry !== "object") continue;
    rawIssues(
      (entry as Record<string, unknown>).raw,
      { channel, elementIndex, locale },
      out,
      options
    );
    if (elementIndex !== undefined) {
      walkElement(entry as Record<string, unknown>, channel, elementIndex, out, locale, options);
    }
  }
}

function walkElement(
  node: ElementalNode | Record<string, unknown>,
  channel: string,
  elementIndex: number,
  out: TemplateIssue[],
  locale?: string,
  options?: TemplateIssueOptions,
  path: number[] = []
): void {
  // A draft in the editor is not the API's output: a `null` among the elements
  // threw `Cannot read properties of null` and took the WHOLE issue list with
  // it, so a host gating Publish on `useTemplateIssues()` saw no issues at all.
  // Skipping is the failing-open behaviour the rest of this module promises.
  if (!node || typeof node !== "object" || Array.isArray(node)) return;

  const record = node as Record<string, unknown>;
  const at = {
    channel,
    elementIndex,
    ...(locale ? { locale } : {}),
    ...(path.length ? { path } : {}),
  };

  for (const field of TEXT_FIELDS) {
    const value = record[field];
    if (typeof value === "string" && value.includes("{{")) {
      const at_field = { ...at, field };
      const found = issuesInText(value, at_field);
      out.push(...found);
      out.push(...rejectedVariableIssues(value, at_field, options, found));
    }
  }

  // One warning per HTML block, not per conditional: the fix is the same for all of them.
  if (record.type === "html" && typeof record.content === "string") {
    const [first] = findOutlookConditionals(record.content);
    if (first) {
      out.push({
        severity: severityForCode("outlook-conditional-stripped"),
        code: "outlook-conditional-stripped",
        message: OUTLOOK_CONDITIONALS_STRIPPED_MESSAGE,
        ...at,
        field: "content",
        raw: first.raw,
        occurrence: 0,
        start: first.start,
        end: first.end,
      });
    }
  }

  // `if` and `loop` are JavaScript the send runs in a vm2 sandbox
  // (`filter-conditionals.ts`, `loop-evaluation.ts`), not handlebars. One that
  // does not parse fails every send, and nothing said so.
  for (const [field, code] of [
    ["if", "bad-condition-expression"],
    ["loop", "bad-loop-expression"],
  ] as const) {
    const value = record[field];
    if (typeof value !== "string" || isParseableJs(value)) continue;
    out.push({
      severity: severityForCode(code),
      code,
      message:
        field === "if"
          ? "This condition is not valid JavaScript, so every send of this template fails."
          : "This loop is not valid JavaScript, so every send of this template fails.",
      ...at,
      field,
      raw: value,
      occurrence: 0,
    });
  }

  // A plain-path loop (not an arbitrary JS expression the backend might accept)
  // whose root the send's scope never holds always fails — the same rule the
  // List sidebar draws red, so the gate and the sidebar agree.
  const loop = record.loop;
  if (typeof loop === "string" && loop && isLoopPath(loop) && !loopRootAllowed(loop)) {
    out.push({
      severity: severityForCode("loop-unknown-root"),
      code: "loop-unknown-root",
      message: `This loop reads "${loop.split(".")[0]}", which the send never provides, so every send fails. Start it with data, profile, refs or $.`,
      ...at,
      field: "loop",
      raw: loop,
      occurrence: 0,
    });
  }

  if (!locale) walkLocales(record, channel, elementIndex, out);

  if (!Array.isArray(record.elements)) return;

  // The editor stores a text block as a run of `string` (and `link`) parts.
  // Judge the joined strings so a block opened in one part and closed in
  // another is not reported twice as unclosed and unexpected — but the backend
  // compiles every part on its own, so that split shape still fails the send
  // and has to block it.
  const parts = record.elements as Array<Record<string, unknown>>;
  const partText = (part: Record<string, unknown>) =>
    typeof part.content === "string" ? part.content : "";
  const strings = parts.filter((part) => part?.type === "string");
  const joined = strings.map(partText).join("");
  // A run of `string` parts gets no second, data-scoped substitution pass at
  // send, so a bare `{{var "name"}}` here reaches the reader as `{name}` —
  // unlike the same expression in this node's own `content` or a meta title.
  const joinedIssues = joined.includes("{{")
    ? issuesInText(joined, { ...at, field: "content" }, { varFallsBackToData: false })
    : [];
  out.push(...joinedIssues);

  // Rejected names are judged PER PART, not on the joined run: a `{{set}}`
  // reaches only the part that holds it, so judging the join would put a name
  // in scope for parts the send never gives it to. Offsets are shifted into the
  // joined run so a pill still lands where the text is.
  if (joined.includes("{{")) {
    let offset = 0;
    let occurrence = 0;
    for (const part of strings) {
      const partSource = partText(part);
      const shift = offset;
      for (const issue of rejectedVariableIssues(
        partSource,
        { ...at, field: "content" },
        options,
        // The joined run's offsets, shifted back so they line up with this part.
        joinedIssues.map((issue) => ({ ...issue, start: (issue.start ?? 0) - shift }))
      )) {
        out.push({
          ...issue,
          occurrence: occurrence++,
          ...(issue.start === undefined ? {} : { start: issue.start + offset }),
          ...(issue.end === undefined ? {} : { end: issue.end + offset }),
        });
      }
      offset += partSource.length;
    }
  }

  const inline = parts.filter((part) => part?.type === "string" || part?.type === "link");
  const split = inline.length > 1 ? inline.map(partText).find(hasUnbalancedBlock) : undefined;
  if (split !== undefined && !joinedIssues.length) {
    out.push({
      ...at,
      field: "content",
      severity: severityForCode("split-block"),
      code: "split-block",
      message: "A block helper is split across formatting runs. Edit this text to re-save it.",
      raw: split,
      occurrence: 0,
    });
  }

  parts.forEach((child, index) => {
    if (child?.type === "string") return;
    walkElement(child as unknown as ElementalNode, channel, elementIndex, out, locale, undefined, [
      ...path,
      index,
    ]);
  });
}

/** A Teams Adaptive card button must open a URL; the send leaves one without a link out. */
function linklessCardButtonIssues(children: unknown[], channel: string): TemplateIssue[] {
  return children.flatMap((child, index) => {
    const node = child as { type?: string; href?: unknown } | null;
    if (node?.type !== "action" || (typeof node.href === "string" && node.href.trim())) {
      return [];
    }
    return [
      {
        severity: severityForCode("msteams-button-no-link"),
        code: "msteams-button-no-link" as const,
        message: "Add a link to this button. Teams only shows buttons that open a link.",
        channel,
        field: "href",
        elementIndex: index,
        raw: "",
        occurrence: 0,
      },
    ];
  });
}

const PUSH_EMPTY_BODY_MESSAGE =
  "Add body text. Without it, the push shows only the title, and some providers, like OneSignal, reject it.";

/**
 * The longest push title the editor accepts without a warning: the top of the
 * "typically 40-60 characters" the Elemental `meta` docs give for push titles.
 */
export const PUSH_TITLE_MAX_LENGTH = 60;

/**
 * The longest text a field can render, without its variables.
 *
 * A variable's value is unknown until the send, so it counts as nothing. A
 * conditional renders one branch, so the longest branch counts, not their sum.
 */
function longestWrittenText(title: string): string {
  const root = [""];
  const stack: string[][] = [root];
  const append = (text: string) => {
    const branches = stack[stack.length - 1];
    branches[branches.length - 1] += text;
  };
  // Only the longest branch of a closed block can render as its widest.
  const closeBlock = () => {
    const branches = stack.pop() as string[];
    append(branches.reduce((a, b) => (Array.from(b).length > Array.from(a).length ? b : a), ""));
  };

  let cursor = 0;
  for (const span of scanHandlebars(title)) {
    append(title.slice(cursor, span.start));
    cursor = span.end;
    const inner = span.inner.replace(/^~|~$/g, "").trim();
    if (inner.startsWith("#") || (inner.startsWith("^") && inner.length > 1)) {
      stack.push([""]);
    } else if (inner === "else" || inner.startsWith("else ") || inner === "^") {
      if (stack.length > 1) stack[stack.length - 1].push("");
    } else if (inner.startsWith("/") && stack.length > 1) {
      closeBlock();
    }
  }
  append(title.slice(cursor));
  while (stack.length > 1) closeBlock();
  return root[0];
}

function writtenTitleLength(title: string): number {
  return Array.from(longestWrittenText(title).trim()).length;
}

/** A push title, base or translated, that phones would cut off. */
function longPushTitleIssues(record: Record<string, unknown>, channel: string): TemplateIssue[] {
  if (!Array.isArray(record.elements)) return [];
  const children = record.elements as unknown[];
  const metaIndex = children.findIndex(
    (child) => (child as { type?: string } | null)?.type === "meta"
  );
  if (metaIndex === -1) return [];
  const meta = children[metaIndex] as Record<string, unknown>;

  const out: TemplateIssue[] = [];
  const check = (title: unknown, locale?: string) => {
    if (typeof title !== "string") return;
    const length = writtenTitleLength(title);
    if (length <= PUSH_TITLE_MAX_LENGTH) return;
    out.push({
      severity: severityForCode("push-long-title"),
      code: "push-long-title",
      message: `Shorten the title to ${PUSH_TITLE_MAX_LENGTH} characters or fewer (it has ${length}). Phones show it on one line and may cut off the rest.`,
      channel,
      field: "title",
      elementIndex: metaIndex,
      raw: "",
      occurrence: 0,
      ...(locale ? { locale } : {}),
    });
  };

  check(meta.title);
  if (meta.locales && typeof meta.locales === "object") {
    for (const [locale, entry] of Object.entries(meta.locales as Record<string, unknown>)) {
      check((entry as { title?: unknown } | null)?.title, locale);
    }
  }
  return out;
}

/** Whether a node, or anything nested in it, holds text other than whitespace. */
function hasText(node: unknown): boolean {
  if (typeof node === "string") return node.trim().length > 0;
  if (!node || typeof node !== "object") return false;
  if (Array.isArray(node)) return node.some(hasText);
  const record = node as Record<string, unknown>;
  return hasText(record.content) || hasText(record.elements);
}

/**
 * Whether a push element puts anything in the body the send builds.
 *
 * Matches the plain push body the send builds: the title comes from `meta`, `html` is dropped outside email, a button renders as
 * "label: url", an image as its URL and a divider as "---". Only text-bearing
 * elements can render empty.
 */
function rendersInPushBody(node: unknown): boolean {
  if (!node || typeof node !== "object" || Array.isArray(node)) return false;
  const record = node as Record<string, unknown>;
  switch (record.type) {
    case "meta":
    case "html":
    case "comment":
      return false;
    case "text":
    case "quote":
    case "list-item":
      return hasText(record);
    case "list":
    case "group":
    case "columns":
    case "column":
      return Array.isArray(record.elements) && record.elements.some(rendersInPushBody);
    default:
      return true;
  }
}

function pushBodyHasText(children: unknown[]): boolean {
  return children.some(rendersInPushBody);
}

/** Every locale any node under the channel carries a translation for. */
function localesUnder(node: unknown, found = new Set<string>()): Set<string> {
  if (!node || typeof node !== "object") return found;
  if (Array.isArray(node)) {
    node.forEach((child) => localesUnder(child, found));
    return found;
  }
  const record = node as Record<string, unknown>;
  if (record.locales && typeof record.locales === "object") {
    Object.keys(record.locales as Record<string, unknown>).forEach((locale) => found.add(locale));
  }
  localesUnder(record.elements, found);
  return found;
}

/**
 * A push with no body text, in the base content or in any locale.
 *
 * The designer shows the body as a placeholder under the title, and a long
 * title can push it out of view, so a title-only push otherwise publishes
 * without anyone noticing.
 */
function emptyPushBodyIssues(record: Record<string, unknown>, channel: string): TemplateIssue[] {
  // A push written as `raw` is not edited here; leave it alone.
  if (!Array.isArray(record.elements)) return [];
  const children = record.elements as unknown[];
  const bodyIndex = children.findIndex(
    (child) => (child as { type?: string } | null)?.type !== "meta"
  );
  const issue = (locale?: string): TemplateIssue => ({
    severity: severityForCode("push-empty-body"),
    code: "push-empty-body",
    message: PUSH_EMPTY_BODY_MESSAGE,
    channel,
    field: "content",
    // A title-only push has no body element; past the end is the body block the
    // editor adds under the title (see `canvasBlockIndexByElement`).
    elementIndex: bodyIndex === -1 ? children.length : bodyIndex,
    raw: "",
    occurrence: 0,
    ...(locale ? { locale } : {}),
  });

  // One issue is enough when the base body is empty: every locale falls back to it.
  if (!pushBodyHasText(children)) return [issue()];

  const out: TemplateIssue[] = [];
  for (const locale of localesUnder(children)) {
    if (!pushBodyHasText(localizedChildren(record, locale))) out.push(issue(locale));
  }
  return out;
}

/** A channel's elements with one locale's translations applied. */
function localizedChildren(record: Record<string, unknown>, locale: string): unknown[] {
  const localized = applyLocaleToContent(
    { version: "2022-01-01", elements: [record as never] },
    locale
  );
  const channel = localized?.elements?.[0] as unknown as Record<string, unknown>;
  return Array.isArray(channel?.elements) ? (channel.elements as unknown[]) : [];
}

/**
 * The most a push's title and body can weigh. The push docs: "APNs allows 4KB
 * for a normal push … The provider rejects anything over the limit".
 */
export const PUSH_MAX_BYTES = 4096;

const utf8Length = (text: string) => new TextEncoder().encode(text).length;

/** The text an element writes into the push, string parts joined as the send compiles them. */
function pushElementText(node: unknown): string {
  if (typeof node === "string") return node;
  if (!node || typeof node !== "object") return "";
  if (Array.isArray(node)) return node.map(pushElementText).join("");
  const record = node as Record<string, unknown>;
  if (record.type === "meta" || record.type === "html" || record.type === "comment") return "";
  return pushElementText(record.content) + pushElementText(record.elements);
}

/**
 * A push, base or translated, whose written title and body alone pass 4 KB.
 *
 * Variables count as nothing, so this is a floor: the real payload also
 * carries the values, the data and the provider's own fields.
 */
function oversizedPushIssues(record: Record<string, unknown>, channel: string): TemplateIssue[] {
  if (!Array.isArray(record.elements)) return [];

  const check = (children: unknown[], locale?: string): TemplateIssue[] => {
    const sizes = children.map((child) => {
      const node = child as { type?: string; title?: unknown } | null;
      const text = node?.type === "meta" ? node.title : pushElementText(child);
      return typeof text === "string" ? utf8Length(longestWrittenText(text).trim()) : 0;
    });
    const total = sizes.reduce((sum, size) => sum + size, 0);
    if (total <= PUSH_MAX_BYTES) return [];

    // Point at the biggest body block; the title only when there is no body to cut.
    const metaIndex = children.findIndex(
      (child) => (child as { type?: string } | null)?.type === "meta"
    );
    let at = -1;
    sizes.forEach((size, index) => {
      if (index !== metaIndex && size > 0 && (at === -1 || size > sizes[at])) at = index;
    });
    const onTitle = at === -1;
    return [
      {
        severity: severityForCode("push-too-large"),
        code: "push-too-large",
        message: `Shorten the ${onTitle ? "title" : "body"}. The title and body come to ${total.toLocaleString("en-US")} bytes, and APNs rejects a push over 4 KB (4,096 bytes), so it won't be delivered.`,
        channel,
        field: onTitle ? "title" : "content",
        elementIndex: onTitle ? metaIndex : at,
        raw: "",
        occurrence: 0,
        ...(locale ? { locale } : {}),
      },
    ];
  };

  const children = record.elements as unknown[];
  const out = check(children);
  for (const locale of localesUnder(children)) {
    out.push(...check(localizedChildren(record, locale), locale));
  }
  return out;
}

/**
 * Issues in a channel's second or later block, which the editor doesn't show. They still
 * stop the send, but an element index or offset would point into the first block instead.
 * Warnings are left out: nothing in the editor can clear them.
 */
function laterBlockIssues(
  found: TemplateIssue[],
  channel: string,
  blockNumber: number
): TemplateIssue[] {
  return found
    .filter((issue) => issue.severity === "blocking")
    .map(({ severity, code, message, raw }, occurrence) => ({
      severity,
      code,
      message: `In ${channel} block ${blockNumber}, which was added through the API: ${message}`,
      channel,
      field: `block-${blockNumber}`,
      raw,
      occurrence,
      block: blockNumber,
    }));
}

/**
 * Every handlebars issue in a whole template, across every channel.
 *
 * Across every channel deliberately: the backend compiles the template as one
 * unit, so an unclosed block in a channel the author is not looking at takes the
 * entire send with it. An issue that cannot be seen still has to be nameable, or
 * a blocked send button looks like a broken one.
 *
 * Locale overrides are walked too, and their issues carry `locale`.
 */
export function collectTemplateIssues(
  content: ElementalContent | null | undefined,
  options?: TemplateIssueOptions
): TemplateIssue[] {
  const issues: TemplateIssue[] = [];
  if (!content?.elements?.length) return issues;

  const blocksSeen = new Map<string, number>();
  for (const element of content.elements) {
    if (!element || typeof element !== "object" || Array.isArray(element)) continue;
    const record = element as unknown as Record<string, unknown>;

    if (record.type === "channel") {
      const channel = typeof record.channel === "string" ? record.channel : "template";
      const blockNumber = (blocksSeen.get(channel) ?? 0) + 1;
      blocksSeen.set(channel, blockNumber);
      const out: TemplateIssue[] = blockNumber === 1 ? issues : [];

      // A channel's `raw` is delivered as written, apart from `html`.
      rawIssues(record.raw, { channel }, out, options);
      walkLocales(record, channel, undefined, out, options);

      const children = Array.isArray(record.elements) ? record.elements : [];
      children.forEach((child, index) =>
        walkElement(child, channel, index, out, undefined, options)
      );
      if (channel === "msteams" && record.message_format === "adaptive_card") {
        out.push(...linklessCardButtonIssues(children, channel));
      }
      if (channel === "email") {
        out.push(...lowContrastIssues(record, channel, { brandColors: options?.brandColors }));
      }
      if (channel === "push") {
        out.push(...emptyPushBodyIssues(record, channel));
        out.push(...longPushTitleIssues(record, channel));
        out.push(...oversizedPushIssues(record, channel));
      }
      if (out !== issues) issues.push(...laterBlockIssues(out, channel, blockNumber));
      continue;
    }

    walkElement(element, "template", 0, issues, undefined, options);
  }

  return issues;
}
