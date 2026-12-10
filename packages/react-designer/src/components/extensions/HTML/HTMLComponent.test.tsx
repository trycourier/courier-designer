import { fireEvent, render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { HTMLComponent } from "./HTMLComponent";

const blockOf = (code: string) =>
  render(<HTMLComponent code={code} />).container.querySelector(".courier-html-code")!;

describe("HTMLComponent canvas render", () => {
  it("strips script, event handlers and javascript: links from an authored HTML block", () => {
    const html = blockOf(
      `<p>hi</p><img src="x" onerror="alert(1)"><script>alert(2)</script><a href="javascript:alert(3)">x</a>`
    ).innerHTML;

    expect(html).not.toMatch(/onerror|<script|javascript:/i);
    expect(html).toContain("<p>hi</p>");
  });

  it("keeps ordinary email markup, inline styles and variable chips", () => {
    const block = blockOf(
      `<table role="presentation"><tr><td style="color:#c00"><a href="https://example.com">Hi {{name}}</a></td></tr></table>`
    );

    expect(block.querySelector("td")!.getAttribute("style")).toBe("color:#c00");
    expect(block.querySelector("a")!.getAttribute("href")).toBe("https://example.com");
    expect(block.querySelector(".courier-variable-chip")).not.toBeNull();
  });

  it.each([
    ["a leading <style>", `<style>.a{color:red}</style><p class="a">hi</p>`],
    [
      "a full document's head <style>",
      `<!DOCTYPE html><html><head><style>.a{color:red}</style></head><body><p class="a">hi</p></body></html>`,
    ],
    ["CSS wrapped in an HTML comment", `<style><!-- .a{color:red} --></style><p class="a">hi</p>`],
  ])("keeps %s", (_, code) => {
    const block = blockOf(code);

    expect(block.querySelector("style")?.textContent?.trim()).toBe(".a{color:red}");
    expect(block.querySelector("p.a")?.textContent).toBe("hi");
  });

  it("does not let a form in the block submit", () => {
    const form = blockOf(
      `<form action="https://example.com"><input name="q"><button>go</button></form>`
    ).querySelector("form")!;

    expect(fireEvent.submit(form)).toBe(false);
  });

  it("does not let a link in the block navigate the editor", () => {
    const link = blockOf(`<a href="https://example.com">go</a>`).querySelector("a")!;

    expect(fireEvent.click(link)).toBe(false);
  });

  it("does not let an image-map link in the block navigate the editor", () => {
    const area = blockOf(
      `<img usemap="#m" src="x.png"><map name="m"><area shape="rect" coords="0,0,9,9" href="https://example.com"></map>`
    ).querySelector("area")!;

    expect(fireEvent.click(area)).toBe(false);
  });
});
