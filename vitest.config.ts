import { defineConfig } from "vitest/config";

// แยกจาก vite.config.ts (ซึ่งตั้ง root = src/client) — เทสรันจากรากโปรเจกต์ทั้ง shared/server/client
export default defineConfig({
  test: {
    include: ["src/**/*.test.ts"],
    environment: "node",
  },
});
