import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Dev server binds to 0.0.0.0 (--host) so phones on the same LAN can reach it.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    host: true,
  },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
  },
} as any);
