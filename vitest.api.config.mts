import { defineConfig } from "vitest/config";

// Tests that talk to the running LOCAL Supabase. They need a freshly reset database, so run them
// with `pnpm test:api`, which resets it first.
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    environment: "node",
    include: ["tests/api/**/*.test.ts"],
    fileParallelism: false,
    testTimeout: 20_000,
    hookTimeout: 30_000,
  },
});
