import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Popover, PopoverContent, PopoverTrigger } from "./Popover";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "../DropdownMenu";

/**
 * Popovers and menus can render outside the designer's root, so they carry the
 * designer's own marker. styles.scoped.css reaches them through it, and leaves
 * the host's Radix popovers (same library, no marker) alone.
 */
describe("designer portal marker", () => {
  it("is on popover content", () => {
    render(
      <Popover open>
        <PopoverTrigger>Open</PopoverTrigger>
        <PopoverContent>Popover body</PopoverContent>
      </Popover>
    );
    expect(screen.getByText("Popover body")).toHaveAttribute("data-courier-portal");
  });

  it("is on dropdown menu content", () => {
    render(
      <DropdownMenu open>
        <DropdownMenuTrigger>Open</DropdownMenuTrigger>
        <DropdownMenuContent>Menu body</DropdownMenuContent>
      </DropdownMenu>
    );
    expect(screen.getByText("Menu body")).toHaveAttribute("data-courier-portal");
  });
});
