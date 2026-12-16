import { defineConfig } from "vitest/config";

// แยกจาก vite.config.ts (ซึ่งตั้ง root = src/client) — เทสรันจากรากโปรเจกต์ทั้ง shared/server/client
export default defineConfig({
  test: {
    include: ["src/**/*.test.ts", "scripts/**/*.test.ts"],
    environment: "node",
    // บูต Postgres ในหน่วยความจำ (PGlite) + migration ช้าเมื่อเครื่องโหลดหนัก — 10 วิเดิมเคยหมดเวลาทั้งที่โค้ดถูก
    hookTimeout: 30_000,
  },
});
