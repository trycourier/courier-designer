import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
// README order: designer CSS, then the host's own stylesheet (Tailwind preflight).
import "@trycourier/react-designer/styles.css";
import "./host.css";
import { BrandView, TemplateView } from "./harness/DesignerHarness";

// Same paths as the Next host (/, /brand, /inline-onchange); vite preview serves the SPA for each.
const view = window.location.pathname.replace(/^\/|\/$/g, "");

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {view === "brand" ? <BrandView /> : <TemplateView inlineOnChange={view === "inline-onchange"} />}
  </StrictMode>
);
