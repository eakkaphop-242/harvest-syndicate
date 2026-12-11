/**
 * ลอง protocol (#39) กับ server บนเครื่อง
 *   1) เปิด server: `pnpm dev` (หรือ `npx tsx src/server/index.ts`)  — ไม่ต้องเปิด DB
 *   2) อีกหน้าต่าง: `pnpm try:protocol`   (server พอร์ตอื่น: `PORT=2599 pnpm try:protocol`)
 */
import { Client, type Room } from "@colyseus/sdk";
import type { Ack } from "../src/shared/protocol.js";

const url = `ws://localhost:${process.env.PORT ?? 2567}`;
let room: Room;
try {
  room = await new Client(url).joinOrCreate("town");
} catch {
  console.error(`ต่อ ${url} ไม่ได้ — เปิด server ก่อนด้วย pnpm dev`);
  process.exit(1);
}

const waiting = new Map<number, (a: Ack) => void>();
const all: Ack[] = [];
room.onMessage("ack", (a: Ack) => {
  all.push(a);
  if (a.reqId != null) waiting.get(a.reqId)?.(a);
});
let next = 1;
const send = (name: string, data: unknown) =>
  new Promise<Ack>((resolve) => {
    const reqId = next++;
    waiting.set(reqId, resolve);
    room.send(name, { reqId, data });
  });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

let pass = 0;
let fail = 0;
const check = (label: string, got: string, want: string) => {
  const ok = got === want;
  ok ? pass++ : fail++;
  console.log(`${ok ? "✅" : "❌"} ${label.padEnd(44)} ได้ ${got}${ok ? "" : `  (ควรได้ ${want})`}`);
};
const show = (a: Ack) => (a.ok ? "ok" : a.code!);

console.log(`ต่อ ${url} แล้ว (session ${room.sessionId})\n`);
check("คำสั่งถูก dev.echo {n:5}", show(await send("dev.echo", { n: 5 })), "ok");
check("ทศนิยม dev.echo {n:1.5}", show(await send("dev.echo", { n: 1.5 })), "invalid_payload");
check("ติดลบ dev.echo {n:-1}", show(await send("dev.echo", { n: -1 })), "invalid_payload");
check("เกินเพดาน dev.echo {n:99999}", show(await send("dev.echo", { n: 99999 })), "invalid_payload");
check("ฟิลด์เกิน dev.echo {n:1, hack:1}", show(await send("dev.echo", { n: 1, hack: 1 })), "invalid_payload");
check("ชื่อที่ไม่มี nope.x", show(await send("nope.x", {})), "unknown_message");
const f = await send("dev.fail", {});
check("handler ปฏิเสธ → code ไม่ใช่ข้อความดิบ", `${show(f)} keys=${Object.keys(f).join(",")}`, "not_allowed keys=reqId,name,ok,code");

const spends = await Promise.all([1, 2, 3].map(() => send("dev.spend", { amount: 100 })));
check("จ่าย 100 พร้อมกัน 3 ครั้ง (มีเงิน 100)", spends.map(show).join(","), "ok,not_allowed,not_allowed");

await sleep(2500); // รอ token เติม
for (let i = 0; i < 50; i++) room.send("dev.echo", { reqId: 10_000 + i, data: { n: 1 } });
await sleep(500);
const burst = all.filter((a) => (a.reqId ?? 0) >= 10_000);
const limited = burst.filter((a) => a.code === "rate_limited").length;
check("ส่งรวด 50 ครั้ง → โดนจำกัดบางส่วน", limited > 0 && burst.length === 50 ? "บางส่วนโดน rate_limited" : `rate_limited=${limited}`, "บางส่วนโดน rate_limited");
console.log(`   (ผ่าน ${50 - limited} โดนจำกัด ${limited} — ปรับได้ที่ CMD_RATE_PER_SEC / CMD_BURST)`);

console.log(`\nสรุป: ผ่าน ${pass} ไม่ผ่าน ${fail}`);
room.leave();
process.exit(fail ? 1 : 0);
