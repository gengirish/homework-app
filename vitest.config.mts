import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  resolve: { tsconfigPaths: true },
  test: {
    environment: "jsdom",
    // Every file gets its own browser environment. On a busy laptop more of them at once fail to start.
    maxWorkers: 3,
    include: ["src/**/*.test.{ts,tsx}"],
  },
});
