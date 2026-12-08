// Copied into each consumer host as-is. Uses only the public API, the way a
// customer would, so a broken export or type fails the host's typecheck/build.
import { useCallback, useState, type ComponentProps } from "react";
import {
  BrandEditor,
  BrandProvider,
  TemplateEditor,
  TemplateProvider,
  darkTheme,
  lightTheme,
  type ElementalContent,
} from "@trycourier/react-designer";

// Same-origin so the Playwright route mock needs no CORS handling.
const API_URL = "/mock-courier/client/q";

// Module constant: the editor treats a new routing object as a routing change.
const ROUTING: ComponentProps<typeof TemplateEditor>["routing"] = {
  method: "single",
  channels: ["email", "sms"],
};

export const SEED_TEXT = "Consumer seed text";

const initialValue: ElementalContent = {
  version: "2022-01-01",
  elements: [
    {
      type: "channel",
      channel: "email",
      elements: [
        { type: "meta", title: "Consumer subject" },
        { type: "text", align: "left", content: SEED_TEXT },
      ],
    },
  ],
};

declare global {
  interface Window {
    __designerChanges?: ElementalContent[];
  }
}

// Plain host markup styled only by the host's Tailwind; the smoke test reads
// these computed styles to catch designer CSS leaking into the host page.
function HostProbes() {
  return (
    <div data-testid="host-probes" className="p-4">
      <h1 data-testid="probe-heading" className="text-2xl font-bold">
        Host heading
      </h1>
      <p data-testid="probe-paragraph" className="mt-4">
        Host paragraph
      </p>
      <ul data-testid="probe-list" className="list-disc pl-6">
        <li>Host list item</li>
      </ul>
      <a data-testid="probe-link" className="text-blue-600 underline" href="#host">
        Host link
      </a>
    </div>
  );
}

// `inlineOnChange` reproduces the plain `onChange={(v) => ...}` pattern; the smoke
// test tracks it as a known issue (it re-fires forever once the host re-renders).
export function TemplateView({ inlineOnChange = false }: { inlineOnChange?: boolean }) {
  const [dark, setDark] = useState(false);
  const [changeCount, setChangeCount] = useState(0);
  const handleChange = useCallback((value: ElementalContent) => {
    (window.__designerChanges ??= []).push(value);
    setChangeCount((n) => n + 1);
  }, []);

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <HostProbes />
      <div className="flex items-center gap-4 px-4">
        <button
          type="button"
          data-testid="toggle-theme"
          className="rounded bg-indigo-600 px-3 py-1 text-white"
          onClick={() => setDark((d) => !d)}
        >
          {dark ? "Light" : "Dark"} theme
        </button>
        <span data-testid="change-count">{changeCount}</span>
      </div>
      <div style={{ height: 820 }} className="m-4 border border-slate-300">
        <TemplateProvider
          templateId="consumer-template"
          tenantId="consumer-tenant"
          token="consumer-token"
          apiUrl={API_URL}
        >
          <TemplateEditor
            theme={dark ? darkTheme : lightTheme}
            value={initialValue}
            autoSave={false}
            routing={ROUTING}
            onChange={inlineOnChange ? (value) => handleChange(value) : handleChange}
          />
        </TemplateProvider>
      </div>
    </main>
  );
}

export function BrandView() {
  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <HostProbes />
      <div style={{ height: 820 }} className="m-4 border border-slate-300">
        <BrandProvider tenantId="consumer-tenant" token="consumer-token" apiUrl={API_URL}>
          <BrandEditor autoSaveDebounce={200} />
        </BrandProvider>
      </div>
    </main>
  );
}
