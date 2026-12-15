/**
 * ล็อกอินแบบ dev (ไม่ผ่าน Google) สำหรับสคริปต์ try — server ต้องเปิดด้วย `DEV_LOGIN=1` (`pnpm dev` ตั้งให้แล้ว)
 * บัญชี `dev:<devId>` + ตัวละครชื่อ `name` (มีอยู่แล้วก็ใช้ตัวเดิม)
 */
import { Client } from "@colyseus/sdk";
import { DEFAULT_CHARACTER_APPEARANCE } from "../../src/shared/protocol.js";

export const PORT = process.env.PORT ?? "2567";
export const HTTP = `http://localhost:${PORT}`;
export const WS = `ws://localhost:${PORT}`;

export async function devLogin(devId: string): Promise<string> {
  let r: Response;
  try {
    r = await fetch(`${HTTP}/api/auth/dev-login`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ devId }) });
  } catch {
    console.error(`ต่อ ${HTTP} ไม่ได้ — เปิด server ก่อนด้วย pnpm dev`);
    process.exit(1);
  }
  if (r.status === 404) {
    console.error("server ไม่ได้เปิด DEV_LOGIN — ใช้ `pnpm dev` หรือ `DEV_LOGIN=1 npx tsx src/server/index.ts`");
    process.exit(1);
  }
  const b = (await r.json()) as { token?: string };
  if (!b.token) throw new Error(`dev-login ไม่สำเร็จ: ${JSON.stringify(b)}`);
  return b.token;
}

export async function api(token: string, method: string, path: string, body?: unknown): Promise<{ status: number; ok: boolean; code?: string; [k: string]: unknown }> {
  const r = await fetch(`${HTTP}/api${path}`, {
    method,
    headers: { authorization: `Bearer ${token}`, ...(body ? { "content-type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: r.status, ...((await r.json()) as { ok: boolean }) };
}

/** ล็อกอิน + มีตัวละครแน่ ๆ → Client ที่แนบ token แล้ว (join ห้องได้) */
export async function devClient(devId: string, name: string): Promise<{ client: Client; token: string }> {
  const token = await devLogin(devId);
  const c = await api(token, "POST", "/character", { name, appearance: DEFAULT_CHARACTER_APPEARANCE });
  if (!c.ok && c.code !== "account.has_character") throw new Error(`สร้างตัวละคร ${name} ไม่ได้: ${c.code}`);
  const client = new Client(WS);
  client.auth.token = token;
  return { client, token };
}
