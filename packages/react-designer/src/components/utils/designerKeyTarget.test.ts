import { afterEach, describe, expect, it } from "vitest";
import { shouldCanvasIgnoreKey } from "./designerKeyTarget";

const keyFrom = (target: EventTarget) => ({ target });

describe("shouldCanvasIgnoreKey", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("leaves keys from the canvas and the body to the canvas", () => {
    document.body.innerHTML = `<div class="theme-container"><div id="canvas" tabindex="0"></div></div>`;
    expect(shouldCanvasIgnoreKey(keyFrom(document.getElementById("canvas")!))).toBe(false);
    expect(shouldCanvasIgnoreKey(keyFrom(document.body))).toBe(false);
  });

  it("ignores keys from the text toolbar and from popovers", () => {
    document.body.innerHTML = `
      <div class="theme-container">
        <div data-text-menu role="toolbar"><button id="bold"></button></div>
        <div data-radix-popper-content-wrapper><button id="swatch"></button></div>
      </div>`;
    expect(shouldCanvasIgnoreKey(keyFrom(document.getElementById("bold")!))).toBe(true);
    expect(shouldCanvasIgnoreKey(keyFrom(document.getElementById("swatch")!))).toBe(true);
  });

  it("ignores keys from the host page outside the designer", () => {
    document.body.innerHTML = `<button id="host">Send</button><div class="theme-container"></div>`;
    expect(shouldCanvasIgnoreKey(keyFrom(document.getElementById("host")!))).toBe(true);
  });

  it("reads the real origin of a key pressed inside a shadow root", () => {
    document.body.innerHTML = `<div id="shadow-host"></div>`;
    const host = document.getElementById("shadow-host")!;
    const shadow = host.attachShadow({ mode: "open" });
    shadow.innerHTML = `<div class="theme-container"><div id="canvas" tabindex="0"></div><div data-text-menu><button id="bold"></button></div></div>`;
    const canvas = shadow.getElementById("canvas")!;
    const bold = shadow.getElementById("bold")!;
    // At the document the target is the shadow host; the composed path still starts at the origin.
    expect(
      shouldCanvasIgnoreKey({ target: host, composedPath: () => [canvas, host] } as never)
    ).toBe(false);
    expect(shouldCanvasIgnoreKey({ target: host, composedPath: () => [bold, host] } as never)).toBe(
      true
    );
  });
});
