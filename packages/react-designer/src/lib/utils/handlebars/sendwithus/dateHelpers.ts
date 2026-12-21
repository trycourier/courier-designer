import { addMilliseconds, fromUnixTime, isValid, parseISO } from "date-fns";
import { format, toDate, utcToZonedTime } from "date-fns-tz";
import {
  timezoneDaylightAbbreviationMap,
  timezoneStandardAbbreviationMap,
} from "./timezoneAbbreviations";

/**
 * Mirrors `handlebars/helpers/universal/sendwithus/*` in trycourier/backend, on
 * the same pinned date-fns versions. The one deliberate difference: where the
 * backend formats in "the runtime's timezone", that runtime is a UTC Lambda, so
 * the preview formats in UTC rather than the author's browser timezone.
 */

const MS_MIN = 60000;
const MS_HOUR = MS_MIN * 60;
const RUNTIME_TIME_ZONE = "UTC";

const mappings: Record<string, string> = {
  "%A": "eeee",
  "%B": "MMMM",
  "%H": "HH",
  "%I": "hh",
  "%M": "mm",
  "%S": "ss",
  "%Y": "yyyy",
  "%a": "eee",
  "%b": "MMM",
  "%d": "dd",
  "%m": "MM",
  "%y": "yy",
  "%p": "aaa",
  "%z": "z",
  "%Z": "z",
};

/** Replaces every strftime token. Unknown ones are left for date-fns to reject. */
const toDateFnsPattern = (input: string) =>
  input.replace(/%[A-Za-z]/g, (token) => mappings[token] ?? token);

const isISOString = (isoString: string) =>
  !!isoString.match(
    /(\d{4}-[01]\d-[0-3]\dT[0-2]\d:[0-5]\d:[0-5]\d\.\d+)|(\d{4}-[01]\d-[0-3]\dT[0-2]\d:[0-5]\d:[0-5]\d)|(\d{4}-[01]\d-[0-3]\dT[0-2]\d:[0-5]\d)/
  );

/**
 * `parseISO`, reading a string with no `Z` or offset as UTC, as the renderer does. date-fns reads
 * it in the machine's zone, which is UTC for the renderer and the author's own zone here.
 */
function parseSentISO(value: string): Date {
  if (typeof value !== "string") return parseISO(value);
  // Split where date-fns does.
  const [date, time] = value.split(/[T ]/);
  if (time && /[Z+-]/.test(time)) return parseISO(value);
  return parseISO(`${date}T${time || "00:00"}Z`);
}

/** UTC offset in minutes for an Intl "shortOffset" name: "GMT" is 0, "GMT-4" is -240. */
function offsetMinutes(dtf: Intl.DateTimeFormat, date: Date): number {
  const name = dtf.formatToParts(date).find((p) => p.type === "timeZoneName")?.value ?? "";
  const match = name.match(/^GMT(?:([+-])(\d{1,2})(?::(\d{2}))?)?$/);
  if (!match) return NaN;
  if (!match[1]) return 0;
  const minutes = parseInt(match[2], 10) * 60 + parseInt(match[3] ?? "0", 10);
  return match[1] === "-" ? -minutes : minutes;
}

/** Standard time is the smaller of the January and July offsets, in either hemisphere. */
function isInDST(timeZone: string, date: Date): boolean {
  const dtf = new Intl.DateTimeFormat("en-US", { timeZone, timeZoneName: "shortOffset" });
  const year = date.getUTCFullYear();
  const janOffset = offsetMinutes(dtf, new Date(Date.UTC(year, 0, 1)));
  const julOffset = offsetMinutes(dtf, new Date(Date.UTC(year, 6, 1)));
  return janOffset !== julOffset && offsetMinutes(dtf, date) > Math.min(janOffset, julOffset);
}

/** The zone's en-US name at an instant: "EDT", "GMT+11" (short) or "Eastern Daylight Time". */
const intlZoneName = (timeZone: string, instant: Date, style: "short" | "long"): string =>
  new Intl.DateTimeFormat("en-US", { timeZone, timeZoneName: style })
    .formatToParts(instant)
    .find((p) => p.type === "timeZoneName")?.value ?? timeZone;

/** Intl's short name, or the map's abbreviation where Intl only has an offset ("GMT+11"). */
function timeZoneAbbreviation(timeZone: string, instant: Date): string {
  const name = intlZoneName(timeZone, instant, "short");
  if (!/^GMT[+-]/.test(name)) return name;
  const map = isInDST(timeZone, instant)
    ? timezoneDaylightAbbreviationMap
    : timezoneStandardAbbreviationMap;
  return map[timeZone] ?? timeZone;
}

/** "GMT+9" or "GMT-3:30", the way Intl writes an offset. */
function offsetName(offsetMs: number): string {
  const minutes = Math.abs(offsetMs) / MS_MIN;
  const mins = minutes % 60;
  const suffix = mins ? `:${String(mins).padStart(2, "0")}` : "";
  return `GMT${offsetMs < 0 ? "-" : "+"}${Math.floor(minutes / 60)}${suffix}`;
}

/**
 * Writes out date-fns's `ppp` and `pppp` so that their zone is a plain `z`. date-fns would
 * otherwise name it from the machine's offset.
 */
const expandLongTimes = (pattern: string): string =>
  pattern.replace(/(P*)p{3,}|'(?:''|[^'])*(?:'|$)/g, (token, date: string | undefined) => {
    if (token.startsWith("'")) return token;
    const separator = !date ? "" : date.length >= 3 ? " 'at' " : ", ";
    return `${date}${separator}h:mm:ss a z`;
  });

/**
 * The instant tokens, pinned before the date is moved.
 *
 * Formatting in a zone means handing `format` a Date whose LOCAL fields read as
 * that zone's wall clock — which is right for every field token and wrong for
 * `t` and `T`, the seconds and milliseconds since the epoch, since the shifted
 * Date is a different instant. The renderer runs in UTC and prints the true
 * epoch; the preview printed one shifted by the author's own zone, so
 * `%B %d at %H:%M` — whose "at" is an AM/PM token and an epoch token — differed
 * by the browser offset while the visible time agreed.
 *
 * They are replaced by quoted literals, which date-fns emits verbatim.
 */
function pinInstantTokens(pattern: string, date: Date | number): string {
  const time = toDate(date).getTime();
  let out = "";
  let quoted = false;
  for (let i = 0; i < pattern.length; i++) {
    const char = pattern[i];
    if (char === "'") {
      quoted = !quoted;
      out += char;
      continue;
    }
    if (!quoted && (char === "t" || char === "T")) {
      // A run of the same token is one token, whatever its length.
      let run = 1;
      while (pattern[i + run] === char) run += 1;
      i += run - 1;
      out += `'${char === "t" ? Math.floor(time / 1000) : time}'`;
      continue;
    }
    out += char;
  }
  return out;
}

/** Stands in for a zone name while date-fns formats the rest (private-use character). */
const ZONE_NAME_MARK = "\uE000";

/**
 * Formats `date` in `zone`, naming the zone at that instant for each `z` outside quoted text.
 * `writtenOffset` names the offset of an ISO string rendered as written, with no zone passed.
 */
function formatIn(
  date: Date,
  pattern: string,
  zone: string | undefined,
  writtenOffset?: string
): string {
  const timeZone = zone ?? RUNTIME_TIME_ZONE;
  const spellsOutName = pattern.includes("zzzz");
  const names: string[] = [];

  const expanded = pattern.includes("z") && !spellsOutName ? expandLongTimes(pattern) : pattern;
  const marked = expanded.replace(/z+|'(?:''|[^'])*(?:'|$)/g, (token) => {
    if (token.startsWith("'")) return token;
    if (token.length >= 4) names.push(intlZoneName(timeZone, date, "long"));
    else if (writtenOffset && !spellsOutName) names.push(writtenOffset);
    else if (zone === undefined || spellsOutName) names.push(intlZoneName(timeZone, date, "short"));
    else names.push(timeZoneAbbreviation(timeZone, date));
    return ZONE_NAME_MARK;
  });

  const formatted = format(utcToZonedTime(date, timeZone), pinInstantTokens(marked, date), {
    timeZone,
  });
  return names.reduce((acc, name) => acc.replace(ZONE_NAME_MARK, () => name), formatted);
}

/** `swu_datetimeformat` and its `datetime-format` alias. */
export function swuDateTimeFormat(time: number | string, input: string, timeZone?: string) {
  const zone = typeof timeZone === "string" ? timeZone : undefined;
  const pattern = toDateFnsPattern(input);

  if (typeof time === "number") {
    if (!Number.isInteger(time)) {
      throw new Error("swu_datetimeformat expects milliseconds since epoch as an input");
    }
    return formatIn(toDate(time), pattern, zone);
  }

  if (!isISOString(time)) {
    throw new Error("swu_datetimeformat expects string values to be ISO-8601 formatted");
  }

  // The backend re-applies the string's own offset so the wall-clock time
  // survives; its runtime offset is 0 (UTC), so only the string's counts here.
  const match = time.match(/([+-])(\d\d)(\d\d)/) ?? [];
  const op = match[1] === "-" ? -1 : 1;
  const tzHours = match[2] ? parseInt(match[2], 10) : 0;
  const tzMins = match[3] ? parseInt(match[3], 10) : 0;
  const offsetMs = (tzHours * MS_HOUR + tzMins * MS_MIN) * op;
  const date = addMilliseconds(parseSentISO(time), offsetMs);
  const writtenOffset = zone === undefined && offsetMs !== 0 ? offsetName(offsetMs) : undefined;
  return formatIn(date, pattern, zone, writtenOffset);
}

export function swuIso8601ToTime(value: string) {
  const date = parseSentISO(value);
  if (!isValid(date)) throw new Error("swu_iso8601_to_time expects ISO-8601 formatted string");
  return date.getTime();
}

export function swuTimestampToTime(timestamp: number) {
  if (!Number.isInteger(timestamp)) {
    throw new Error("swu_timestamp_to_time expects a valid UNIX epoch timestamp");
  }
  const date = fromUnixTime(timestamp);
  if (!isValid(date)) {
    throw new Error("swu_timestamp_to_time expects a valid UNIX epoch timestamp");
  }
  return date.getTime();
}
