import fs from "node:fs";
import path from "node:path";
import type { ReactElement } from "react";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { render, waitFor } from "@testing-library/react";
import { chromium, type Browser } from "playwright-core";
import { MSTeamsPreview } from "./MSTeams/MSTeamsPreview";
import { PushPreview } from "./Push/PushPreview";
import { SlackPreview } from "./Slack/SlackPreview";
import { SMSPreview } from "./SMS/SMSPreview";
import { WhatsappPreview } from "./Whatsapp/WhatsappPreview";

// jsdom can't parse the stylesheet's `:has()` rules, so the cascade is measured in
// Chromium: the preview's markup from jsdom, styled by the built CSS.
const cssPath = path.resolve(__dirname, "../../../../dist/styles.css");
const canRun = fs.existsSync(cssPath) && fs.existsSync(chromium.executablePath());

type Scheme = "light" | "dark";

const previews: Record<string, (scheme: Scheme) => ReactElement> = {
  sms: (s) => <SMSPreview text="Hello" colorScheme={s} />,
  push: (s) => <PushPreview title="Title" body="Hello" colorScheme={s} />,
  whatsapp: (s) => (
    <WhatsappPreview elements={[{ type: "text", content: "Hello" }]} colorScheme={s} />
  ),
  slack: (s) => <SlackPreview elements={[{ type: "text", content: "Hello" }]} colorScheme={s} />,
  msteams: (s) => (
    <MSTeamsPreview elements={[{ type: "text", content: "Hello" }]} colorScheme={s} />
  ),
};

const luminance = (rgb: string) => {
  const [r, g, b] = rgb.match(/\d+/g)!.map(Number);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** The text's colour and the colour of the nearest painted background behind it. */
const measure = async (browser: Browser, element: ReactElement) => {
  const { container, unmount } = render(element);
  await waitFor(() => {
    if (!Array.from(container.querySelectorAll("p")).some((p) => p.textContent === "Hello")) {
      throw new Error("not drawn yet");
    }
  });
  const markup = container.innerHTML;
  unmount();

  const page = await browser.newPage();
  await page.setContent(`<style>${fs.readFileSync(cssPath, "utf8")}</style>${markup}`);
  const result = await page.evaluate(() => {
    // The innermost element holding the text: whatever colour it computes is what's painted.
    const p = Array.from(document.querySelectorAll(".ProseMirror *"))
      .reverse()
      .find((el) => el.textContent?.trim() === "Hello");
    if (!p) throw new Error("text not found");
    let bg = "rgba(0, 0, 0, 0)";
    for (let el: Element | null = p; el && bg === "rgba(0, 0, 0, 0)"; el = el.parentElement) {
      bg = getComputedStyle(el).backgroundColor;
    }
    return { color: getComputedStyle(p).color, background: bg };
  });
  await page.close();
  return result;
};

describe.skipIf(!canRun)("channel preview colours in the built CSS", () => {
  let browser: Browser;
  beforeAll(async () => {
    browser = await chromium.launch();
  }, 60_000);
  afterAll(() => browser?.close());

  // Slack's own text colours (--courier-slack-text), not the canvas's dark #171717.
  it("draws Slack text in Slack's colours, light and dark", async () => {
    expect((await measure(browser, previews.slack("light"))).color).toBe("rgb(29, 28, 29)");
    expect(await measure(browser, previews.slack("dark"))).toEqual({
      color: "rgb(209, 210, 211)",
      background: "rgb(26, 29, 33)",
    });
  }, 60_000);

  it.each(Object.keys(previews))(
    "draws %s text readable on its background in both schemes",
    async (name) => {
      for (const scheme of ["light", "dark"] as const) {
        const { color, background } = await measure(browser, previews[name](scheme));
        const textIsLighter = luminance(color) > luminance(background);
        expect(textIsLighter, `${scheme}: ${color} on ${background}`).toBe(scheme === "dark");
      }
    },
    60_000
  );
});
