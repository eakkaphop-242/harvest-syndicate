import path from "node:path";
import pg from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { config } from "../core/config.js";
import * as schema from "./schema/index.js";
import type { Database } from "./types.js";

export interface OpenDb { db: Database; close: () => Promise<void>; kind: "postgres" | "memory" }

/**
 * เปิด DB ตอนบูต + รัน migration (มติ docs/tech/19 ข้อ 0.8: migration รันตอนบูต)
 * เครื่อง dev ที่ไม่ได้เปิด Docker → ใช้ Postgres ในหน่วยความจำ (PGlite) แทน พร้อมเตือน (ข้อมูลหายเมื่อปิด)
 * production ต่อไม่ได้ = หยุดทันที
 */
export async function openDatabase(url = config.DATABASE_URL): Promise<OpenDb> {
  const pool = new pg.Pool({ connectionString: url, connectionTimeoutMillis: 3000 });
  try {
    await pool.query("select 1");
    const db = drizzle(pool, { schema });
    await migrate(db, { migrationsFolder: path.resolve("drizzle") });
    return { db: db as unknown as Database, close: () => pool.end(), kind: "postgres" };
  } catch (e) {
    await pool.end().catch(() => {});
    if (process.env.NODE_ENV === "production") throw e;
    console.warn(`⚠️  ต่อ Postgres ไม่ได้ (${(e as { code?: string }).code ?? (e as Error).message}) → ใช้ DB ในหน่วยความจำ (PGlite) ข้อมูลหายเมื่อปิด server · ใช้ DB จริง: pnpm db:up`);
    const { createMemoryDb } = await import("./memory-db.js"); // devDependency — โหลดเฉพาะตอนใช้
    return { ...(await createMemoryDb()), kind: "memory" };
  }
}
