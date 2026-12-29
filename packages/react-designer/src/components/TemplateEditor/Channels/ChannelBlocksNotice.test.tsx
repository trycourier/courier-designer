import { render, renderHook, screen } from "@testing-library/react";
import { createStore, Provider } from "jotai";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";
import type { ElementalContent } from "@/types/elemental.types";
import { templateEditorContentAtom } from "../store";
import { ChannelBlocksNotice, useRemovesSeveralBlocks } from "./ChannelBlocksNotice";

const withBlocks = (...blocks: Array<Record<string, unknown>>) => {
  const store = createStore();
  store.set(templateEditorContentAtom, {
    version: "2022-01-01",
    elements: blocks.map((block) => ({ type: "channel", elements: [], ...block })),
  } as unknown as ElementalContent);
  return ({ children }: { children: ReactNode }) => <Provider store={store}>{children}</Provider>;
};

describe("ChannelBlocksNotice", () => {
  it("says which block is being edited and when it is sent", () => {
    render(<ChannelBlocksNotice channel="email" />, {
      wrapper: withBlocks({ channel: "email", if: 'data.variant === "a"' }, { channel: "email" }),
    });

    expect(screen.getByRole("status").textContent).toBe(
      'This template has 2 email blocks. You\'re editing the first one (shown when data.variant === "a"). ' +
        "The others were added through the API, and edits here don't change them."
    );
  });

  it("leaves the condition out when the block has none", () => {
    render(<ChannelBlocksNotice channel="sms" />, {
      wrapper: withBlocks({ channel: "sms" }, { channel: "sms" }, { channel: "sms" }),
    });

    expect(screen.getByRole("status").textContent).toContain(
      "This template has 3 SMS blocks. You're editing the first one. The others"
    );
  });

  it("stays away from templates with one block per channel", () => {
    render(<ChannelBlocksNotice channel="email" />, {
      wrapper: withBlocks({ channel: "email" }, { channel: "sms" }),
    });

    expect(screen.queryByRole("status")).toBeNull();
  });
});

describe("useRemovesSeveralBlocks", () => {
  it.each([
    [1, undefined],
    [2, "This template has 2 email blocks. Removing Email deletes both."],
    [3, "This template has 3 email blocks. Removing Email deletes all 3."],
  ])("describes removing %i block(s)", (count, expected) => {
    const { result } = renderHook(() => useRemovesSeveralBlocks("email"), {
      wrapper: withBlocks(...Array.from({ length: count }, () => ({ channel: "email" }))),
    });

    expect(result.current).toBe(expected);
  });
});
