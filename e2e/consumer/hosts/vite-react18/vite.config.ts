import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  preview: { port: 4173 },
  build: {
    // The designer gets its own chunk so its JS/CSS size can be tracked.
    chunkSizeWarningLimit: 10_000,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("/node_modules/@trycourier/react-designer/")) return "courier-designer";
        },
      },
    },
  },
});
