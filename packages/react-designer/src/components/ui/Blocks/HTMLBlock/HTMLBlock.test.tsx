import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { HTMLBlock } from "./HTMLBlock";

describe("HTMLBlock", () => {
  it("is titled Custom code in the block panel", () => {
    render(<HTMLBlock />);
    expect(screen.getByText("Custom code")).toBeInTheDocument();
  });

  it("keeps the short HTML name in the block list", () => {
    render(<HTMLBlock draggable />);
    expect(screen.getByText("HTML")).toBeInTheDocument();
  });
});
