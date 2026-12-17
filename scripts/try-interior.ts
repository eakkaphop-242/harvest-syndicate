/**
 * ลองห้องภายใน (#141): โหลด .tmj จริง (`loadMaps`) จำลองเดินจาก `entry` ไปทุกจุด interact แล้วออกประตู
 * ตรวจ 9 ข้อตามหัวข้อ E ของ issue — ไม่ต้องเปิด server/DB/Tiled
 *   pnpm try:interior [roomId]   (ไม่ใส่ roomId = ทุกห้อง interior-*)
 * วาดภาพ PNG ต่อห้องที่ art/inbox/interior-<ห้อง>.png (tile จริงจาก ground.tsj + พร็อพจริงถ้ามี) ให้ UX ตรวจแทนฉากเกมจริงที่ยังไม่มี
 * ตรรกะการตรวจอยู่ใน `./lib/interior.ts` (ไฟล์นี้เป็นแค่ CLI — เทสเรียก lib ตรงๆ ไม่ผ่าน process.exit)
 */
import { loadMaps } from "../src/server/modules/movement/maps.js";
import { asciiMap, ICON, listInteriorRooms, readRaw, render, testRoom } from "./lib/interior.js";

async function main() {
  const roomIds = listInteriorRooms(process.argv[2]);
  const maps = loadMaps(undefined, { includeDev: true });
  let failCount = 0, passRooms = 0;
  for (const roomId of roomIds) {
    const raw = readRaw(roomId);
    const r = testRoom(maps, roomId, raw);
    console.log(`\n■ ${roomId}`);
    for (const c of r.checks) console.log(`  ${ICON[c.status]} ${c.label}`);
    const map = maps.get(roomId);
    if (map) {
      for (const row of asciiMap(map, raw, r.path)) console.log("   " + row);
      console.log("   (# ชน · . เดินได้ · D ประตู · S spawn · C เคาน์เตอร์ · G ป้าย · B กล่องรับซื้อ · N จุด NPC · * เส้นทางที่เดินทดสอบ)");
      const png = await render(roomId, map, raw, r.path);
      console.log(`   ภาพ: ${png}`);
    }
    const nFail = r.checks.filter((c) => c.status === "fail").length;
    failCount += nFail;
    if (!nFail) passRooms++;
  }
  console.log(`\nสรุป: ผ่าน ${passRooms} / ${roomIds.length} ห้อง${failCount ? ` — ${failCount} ข้อไม่ผ่านรวม` : ""}`);
  process.exit(failCount ? 1 : 0);
}
void main();
