import type { ReactNode } from "react";
// README order: designer CSS, then the host's own stylesheet (Tailwind v4 preflight).
import "@trycourier/react-designer/styles.css";
import "./globals.css";

export const metadata = { title: "Designer consumer (Next + React 19)" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
