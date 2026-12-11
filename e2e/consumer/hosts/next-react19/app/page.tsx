"use client";

// Imported directly (no next/dynamic ssr:false) so SSR-unsafe module code fails the build.
import { TemplateView } from "./harness/DesignerHarness";

export default function Page() {
  return <TemplateView />;
}
