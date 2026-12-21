import { render } from "@testing-library/react";
import { Provider, createStore } from "jotai";
import React from "react";
import { describe, expect, it } from "vitest";
import { VariableInput } from "./VariableInput";

const renderInput = (props: Partial<React.ComponentProps<typeof VariableInput>>) =>
  render(
    <Provider store={createStore()}>
      <VariableInput value="https://example.com" onChange={() => {}} {...props} />
    </Provider>
  );

describe("VariableInput field", () => {
  it("draws the filled field box when asked", () => {
    const { container } = renderInput({ field: true });
    const box = container.querySelector(".variable-editor-container");
    expect(box?.className).toContain("courier-bg-secondary");
    expect(box?.className).toContain("courier-rounded-lg");
    expect(box?.className).not.toContain("courier-bg-transparent");
  });

  it("stays unframed by default, for hosts that draw their own box", () => {
    const { container } = renderInput({});
    const box = container.querySelector(".variable-editor-container");
    expect(box?.className).toContain("courier-bg-transparent");
    expect(box?.className).not.toContain("courier-bg-secondary");
  });
});
