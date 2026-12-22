import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { Provider, createStore } from "jotai";
import { availableVariablesAtom } from "@/components/TemplateEditor/store";
import type { ElementalIfCondition } from "@/types/conditions.types";
import { BlockConditionsRendererContext, type RenderBlockConditions } from "./BlockConditionsSlot";
import { ConditionsSection } from "./ConditionsSection";

const stored: ElementalIfCondition = [
  {
    conditions: [{ property: "data.plan", operator: "equals", value: "pro" }],
    logical_operator: "and",
  },
];

function renderSection(renderHost: RenderBlockConditions | null, onChange = vi.fn()) {
  const store = createStore();
  store.set(availableVariablesAtom, {
    data: { plan: "" },
    profile: { email: "" },
    tenant: { id: "" },
  });
  render(
    <Provider store={store}>
      <BlockConditionsRendererContext.Provider value={renderHost}>
        <ConditionsSection value={stored} onChange={onChange} />
      </BlockConditionsRendererContext.Provider>
    </Provider>
  );
  return onChange;
}

describe("ConditionsSection host slot", () => {
  it("renders the built-in editor without a host renderer", () => {
    renderSection(null);
    expect(screen.getByText("Conditional Rendering")).toBeTruthy();
  });

  it("hands value, onChange and data/profile suggestions to the host renderer", () => {
    const host = vi.fn<Parameters<RenderBlockConditions>, ReturnType<RenderBlockConditions>>(
      ({ onChange }) => (
        <button type="button" onClick={() => onChange(undefined)}>
          host builder
        </button>
      )
    );
    const onChange = renderSection(host);

    expect(screen.queryByText("Conditional Rendering")).toBeNull();
    const props = host.mock.calls[0][0];
    expect(props.value).toBe(stored);
    expect(props.suggestions).toEqual(["data.plan", "profile.email"]);

    fireEvent.click(screen.getByText("host builder"));
    expect(onChange).toHaveBeenCalledWith(undefined);
  });

  it("keeps the feature attribute so hosts can still hide the section", () => {
    const { container } = render(
      <Provider store={createStore()}>
        <BlockConditionsRendererContext.Provider value={() => <span>host</span>}>
          <ConditionsSection value={undefined} onChange={() => {}} />
        </BlockConditionsRendererContext.Provider>
      </Provider>
    );
    expect(container.querySelector('[data-courier-feature="block-conditionals"]')).toBeTruthy();
  });
});
