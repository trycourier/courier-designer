import type * as DateFns from "date-fns";
import { parseISO } from "date-fns";
import { describe, expect, it, vi } from "vitest";
import { swuDateTimeFormat, swuIso8601ToTime } from "../sendwithus/dateHelpers";
import { validateHandlebars } from "../validateHandlebars";

vi.mock("date-fns", async (importOriginal) => {
  const actual = await importOriginal<typeof DateFns>();
  return { ...actual, parseISO: vi.fn(actual.parseISO) };
});

/**
 * Zone names and repeated tokens, as trycourier/backend's `swu_datetimeformat`
 * renders them. The expected text is that helper's output on a UTC machine.
 */
const JULY = Date.UTC(2024, 6, 15, 16);

describe("a date format that names the time zone", () => {
  it.each([
    [JULY, "%I:%M %p %z", "America/New_York", "12:00 PM EDT"],
    [JULY, "%I:%M %p %Z", "America/New_York", "12:00 PM EDT"],
    [JULY, "z", "Asia/Kolkata", "IST"],
    [JULY, "z", "Asia/Manila", "Asia/Manila"],
    [JULY, "z", "Africa/Casablanca", "Africa/Casablanca"],
    // Southern-hemisphere summer.
    [Date.UTC(2024, 11, 15, 1), "%I:%M %p %z", "Australia/Sydney", "12:00 PM AEDT"],
    [Date.UTC(2024, 6, 15, 2), "%I:%M %p %z", "Australia/Sydney", "12:00 PM AEST"],
    // Just after New York's clocks change.
    [Date.UTC(2024, 2, 10, 7, 30), "z", "America/New_York", "EDT"],
    [Date.UTC(2024, 10, 3, 6, 30), "zzzz", "America/New_York", "Eastern Standard Time"],
    [JULY, "z (O)", "America/New_York", "EDT (GMT-4)"],
    [JULY, "%H:%M 'tz' z", "America/New_York", "12:00 tz EDT"],
    [JULY, "ppp 'Arizona'", "America/Phoenix", "9:00:00 AM MST Arizona"],
  ])("renders %s with %s in %s as %s", (time, format, zone, expected) => {
    expect(swuDateTimeFormat(time, format, zone)).toBe(expected);
  });

  it.each([
    ["2024-07-15T08:59:59Z", "08:59 AM UTC"],
    ["2024-07-15T08:59:59+09:00", "11:59 PM UTC"],
    // Rendered as written, so the label is the written offset.
    ["2024-07-15T08:59:59+0900", "08:59 AM GMT+9"],
    ["2024-07-15T08:59:59-0330", "08:59 AM GMT-3:30"],
  ])("renders %s without a time zone as %s", (iso, expected) => {
    expect(swuDateTimeFormat(iso, "%I:%M %p %z")).toBe(expected);
  });

  it("is accepted by the validator, with or without a time zone", () => {
    expect(validateHandlebars('{{datetime-format data.at "%H:%M %z" "America/New_York"}}')).toEqual(
      []
    );
    expect(validateHandlebars('{{datetime-format data.at "%H:%M z"}}')).toEqual([]);
  });
});

it("replaces every occurrence of a date token", () => {
  expect(swuDateTimeFormat(JULY, "%H:%M - %H:%M", "America/New_York")).toBe("12:00 - 12:00");
});

describe("an ISO time with no offset", () => {
  // The renderer reads it as UTC. date-fns reads it in the machine's zone, and CI runs in UTC, so
  // comparing output alone would pass there. Check that date-fns is always given a zone as well.
  it.each([
    ["2024-07-15T08:59:59", "2024-07-15T08:59:59Z"],
    ["2024-07-15T08:59", "2024-07-15T08:59Z"],
    ["2024-07-15 08:59:59", "2024-07-15T08:59:59Z"],
    ["2024-07-15", "2024-07-15T00:00Z"],
  ])("reads %s as UTC", (iso, utc) => {
    vi.mocked(parseISO).mockClear();
    expect(swuIso8601ToTime(iso)).toBe(Date.parse(utc));
    expect(vi.mocked(parseISO).mock.calls.map(([value]) => value)).toEqual([utc]);
  });

  it("is previewed at the time that is sent", () => {
    vi.mocked(parseISO).mockClear();
    expect(swuDateTimeFormat("2024-07-15T08:59:59", "%H:%M %z")).toBe("08:59 UTC");
    expect(swuDateTimeFormat("2024-07-15T08:59:59", "%H:%M", "America/New_York")).toBe("04:59");
    for (const [value] of vi.mocked(parseISO).mock.calls)
      expect(value).toBe("2024-07-15T08:59:59Z");
  });

  it("leaves a string that has an offset alone", () => {
    expect(swuIso8601ToTime("2024-07-15T08:59:59+09:00")).toBe(Date.UTC(2024, 6, 14, 23, 59, 59));
    expect(swuIso8601ToTime("2024-07-15T08:59:59-0330")).toBe(Date.UTC(2024, 6, 15, 12, 29, 59));
  });
});
