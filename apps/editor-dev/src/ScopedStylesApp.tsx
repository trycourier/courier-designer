import * as React from "react";
import { createRoot } from "react-dom/client";
import { TemplateProvider, TemplateEditor } from "@trycourier/react-designer";

/**
 * ScopedStylesApp - E2E test page for `styles.scoped.css`.
 *
 * Its own HTML entry, so the global `styles.css` the rest of editor-dev imports
 * never loads unless asked for. `?styles=global` loads `styles.css` instead of
 * `styles.scoped.css`, so the two can be compared on the same page. The host
 * elements above the editor carry no styles of their own: with the scoped
 * stylesheet they must keep the browser's defaults.
 */
function ScopedStylesApp() {
  return (
    <div>
      <section data-testid="host">
        <h1 data-testid="host-heading">Host heading</h1>
        <button data-testid="host-button" type="button">
          Host button
        </button>
        <ul data-testid="host-list">
          <li>Host list item</li>
        </ul>
        <div data-testid="host-fade" style={{ animation: "fadeIn 60s linear infinite" }}>
          Host fade
        </div>
        <div data-testid="host-pop" style={{ animation: "pop 60s linear infinite" }}>
          Host pop
        </div>
        <div className="ProseMirror" data-testid="host-prosemirror">
          <h1 data-testid="host-prosemirror-heading">Host editor heading</h1>
        </div>
      </section>
      <div style={{ minWidth: "800px", width: "70%", height: "720px", margin: "0 auto" }}>
        <TemplateProvider
          templateId="ZB0TXK16W55V1TRQHQCXJTADQTMW"
          tenantId="aa45b945-69de-42c5-8324-317a2c09c80b"
          token={import.meta.env.VITE_JWT_TOKEN || "test-token"}
          apiUrl={import.meta.env.VITE_API_URL || "https://api.courier.com/client/q"}
        >
          <TemplateEditor routing={{ method: "single", channels: ["email"] }} />
        </TemplateProvider>
      </div>
    </div>
  );
}

const useGlobalStyles = new URLSearchParams(window.location.search).get("styles") === "global";
await (useGlobalStyles
  ? import("@trycourier/react-designer/styles.css")
  : import("@trycourier/react-designer/styles.scoped.css"));

createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <ScopedStylesApp />
  </React.StrictMode>
);
