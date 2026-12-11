import pg from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { config } from "../core/config.js";
import * as schema from "./schema/index.js";

export const pool = new pg.Pool({ connectionString: config.DATABASE_URL });
export const db = drizzle(pool, { schema });
// ใช้คู่กับ withTx (./tx.ts) และ changeCash (./ledger.ts) — เงินเปลี่ยนได้ทางเดียวผ่าน ledger
