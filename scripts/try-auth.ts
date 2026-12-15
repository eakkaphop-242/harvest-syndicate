/**
 * ลองล็อกอิน / 1 บัญชี = 1 ตัวละคร / เตะ session เก่า / ลบตัวละคร (#37) กับ server บนเครื่อง
 *   1) `pnpm dev` (เปิด DEV_LOGIN ให้แล้ว · ไม่ต้องเปิด DB)   2) อีกหน้าต่าง: `pnpm try:auth`
 * ใช้ปุ่มล็อกอิน dev แทน Google (Google จริงต้องตั้ง GOOGLE_CLIENT_ID/SECRET — ดู .env.example)
 * กรณีลบไม่ได้เพราะมีหนี้/ติดคุก/ลบซ้ำเร็วเกิน อยู่ในเทสต์ `src/server/modules/account/account.test.ts`
 */
import { Client, type Room } from "@colyseus/sdk";
import { CloseCode, DEFAULT_CHARACTER_APPEARANCE, JoinErrorCode, type Ack } from "../src/shared/protocol.js";
import { api, devLogin, WS } from "./lib/dev-login.js";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
let pass = 0, fail = 0;
const check = (label: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  ok ? pass++ : fail++;
  console.log(`${ok ? "✅" : "❌"} ${label.padEnd(46)} ${typeof got === "string" ? got : JSON.stringify(got)}${ok ? "" : `   (ควรได้ ${JSON.stringify(want)})`}`);
};
const joinCode = async (c: Client) => c.joinOrCreate("town").then((r) => { void r.leave(); return "เข้าได้"; }, (e: { code?: number }) => e.code);
const withToken = (t: string) => { const c = new Client(WS); c.auth.token = t; return c; };
const run = Date.now().toString(36).slice(-4); // บัญชี/ชื่อใหม่ทุกครั้งที่รัน
const name = `ลองล็อกอิน${run}`;

check("1) ไม่ล็อกอิน → เข้าห้องไม่ได้", await joinCode(new Client(WS)), JoinErrorCode.unauthenticated);
const token = await devLogin(`try-auth-${run}`);
check("2) ล็อกอินแล้วแต่ยังไม่มีตัวละคร → เข้าไม่ได้", await joinCode(withToken(token)), JoinErrorCode.noCharacter);
check("3) ชื่อสั้นเกิน → ปฏิเสธ", (await api(token, "POST", "/character", { name: "ก", appearance: DEFAULT_CHARACTER_APPEARANCE })).code, "account.invalid_name");
check("4) สร้างตัวละคร", (await api(token, "POST", "/character", { name, appearance: DEFAULT_CHARACTER_APPEARANCE })).ok, true);
const kit = (await api(token, "GET", "/character")).character as { cash: number; backpack: unknown[] };
check("4.1) ตัวละครใหม่ได้ชุดเริ่มต้น (#78)", [kit.cash, kit.backpack.length], [50, 6]);
check("5) สร้างตัวที่ 2 ในบัญชีเดียว → ไม่ได้", (await api(token, "POST", "/character", { name: `${name}2`, appearance: DEFAULT_CHARACTER_APPEARANCE })).code, "account.has_character");
check("6) /api/auth/me เห็นชื่อตัวละคร", ((await api(token, "GET", "/auth/me")).character as { name: string }).name, name);

// เข้าห้อง แท็บที่ 1
const tab1: Room = await withToken(token).joinOrCreate("town");
let tab1Closed: number | null = null;
tab1.onLeave((code) => void (tab1Closed = code));
const acks: Ack[] = [];
tab1.onMessage("ack", (a: Ack) => acks.push(a));
await sleep(150);
const p = (tab1.state as any).players.get(tab1.sessionId) as { x: number; y: number };
// ช่องตรงหน้า (เกิดมาหันลง) — จุดเกิดไม่ใช่แปลงดิน จึงได้ invalid_tile แต่สำคัญคือไม่ใช่ not_allowed (ยังไม่ล็อกอิน) แบบก่อน #37
tab1.send("farm.till", { reqId: 1, data: { tileX: Math.floor(p.x / 32), tileY: Math.floor((p.y - 1e-3) / 32) + 1 } });
await sleep(200);
check("7) farm.till ผ่านด่านล็อกอินแล้ว", acks[0]?.code, "farm.invalid_tile");

// แท็บที่ 2 บัญชีเดียวกัน → แท็บ 1 โดนเตะ
const tab2: Room = await withToken(token).joinOrCreate("town");
await sleep(300);
check("8) เปิดแท็บที่ 2 → แท็บ 1 ถูกเตะ (close code)", tab1Closed, CloseCode.replaced);
const mine = [...(tab2.state as any).players.keys()].filter((k: string) => k === tab1.sessionId || k === tab2.sessionId);
check("9) ในห้องเหลือตัวละครเราตัวเดียว", mine, [tab2.sessionId]);

// แท็บ 2 หลุดเน็ต (รอต่อกลับอยู่) แล้วเข้าจากเครื่องใหม่ → เข้าได้เลย ตัวเก่าหาย ต่อกลับด้วย token เก่าไม่ได้
const oldToken = tab2.reconnectionToken;
tab2.reconnection.enabled = false;
await tab2.leave(false); // หลุดเน็ต ไม่ได้กดออก
await sleep(300);
const tab3: Room = await withToken(token).joinOrCreate("town");
let tab3Closed: number | null = null;
tab3.onLeave((code) => void (tab3Closed = code));
await sleep(300);
const bodies = [...(tab3.state as any).players.keys()].filter((k: string) => [tab1.sessionId, tab2.sessionId, tab3.sessionId].includes(k));
check("10) หลุดเน็ตแล้วเข้าจากที่ใหม่ → เหลือตัวเดียว", bodies, [tab3.sessionId]);
check("11) token ต่อกลับของอันที่หลุด ใช้ไม่ได้แล้ว", await withToken(token).reconnect(oldToken).then(() => "ต่อได้", () => "ต่อไม่ได้"), "ต่อไม่ได้");

// ลบตัวละครระหว่างออนไลน์ → ถูกตัดออกจากห้อง
check("12) ลบตัวละคร", (await api(token, "DELETE", "/character")).ok, true);
await sleep(300);
check("13) ลบแล้วถูกตัดออกจากห้อง", tab3Closed, CloseCode.characterDeleted);
check("14) ลบแล้วเข้าห้องไม่ได้ (ไม่มีตัวละคร)", await joinCode(withToken(token)), JoinErrorCode.noCharacter);
check("15) สร้างใหม่ด้วยชื่อเดิมได้", (await api(token, "POST", "/character", { name, appearance: DEFAULT_CHARACTER_APPEARANCE })).ok, true);
await api(token, "DELETE", "/character"); // เก็บกวาด (ถ้าตั้ง CHARACTER_DELETE_COOLDOWN_HOURS ไว้ ข้อนี้จะโดนกันลบซ้ำ — ไม่นับผล)

check("16) ออกจากระบบ → token ใช้ไม่ได้", [(await api(token, "POST", "/auth/logout")).ok, (await api(token, "GET", "/auth/me")).code], [true, "account.unauthenticated"]);

console.log(`\nผล: ผ่าน ${pass}/${pass + fail}`);
process.exit(fail ? 1 : 0);
