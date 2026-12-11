import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import * as schema from "./schema/index.js";
import type { Database } from "./types.js";

/**
 * Postgres ในหน่วยความจำ (PGlite) + migration ชุดเดียวกับของจริง
 * ใช้ในเทสต์และ `pnpm try:ledger` เมื่อไม่ได้เปิด Docker — ห้ามใช้ใน production
 */
export async function createMemoryDb(): Promise<{ db: Database; close: () => Promise<void> }> {
  const client = new PGlite();
  const db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder: path.resolve("drizzle") });
  return { db: db as unknown as Database, close: () => client.close() };
}
