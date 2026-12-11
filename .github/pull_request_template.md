## สรุปการเปลี่ยนแปลง
- 

## Domain ที่เกี่ยวข้อง & อ้างอิง Issue / RFC
- Domain: `A / B / C / D / E / F / G / H / I`
- Related Issue / RFC: #

## ประเภทของการเปลี่ยนแปลง
- [ ] แก้ไข/เพิ่มเติม GDD หรือเคาะ Open Question (`docs/`)
- [ ] ปรับสมดุล/ตัวเลข Meta ประจำสัปดาห์ (`src/shared/balance-config.ts`)
- [ ] ฟีเจอร์ฝั่ง `src/shared` / `src/server` / `src/client`
- [ ] งาน Art / Tiled Map (`.aseprite`, `.tmj`) หรือ Tooling

## ผลกระทบข้าม Domain (`docs/core/13-domain-dependency-matrix.md`)
- ระบบอื่นที่โดนกระทบตาม:
- ความเสี่ยงช่องโหว่ / Alt-Account (`Q4`) ที่เช็กแล้ว:

## Checklist ก่อนส่ง Review
- [ ] ผลงานใน PR นี้ผมสร้างเอง หรือมีสิทธิ์ส่ง และยอมรับเงื่อนไขใน `LICENSE` (ขอให้ใส่ชื่อผมใน `CONTRIBUTORS.md` ตอน Merge)
- [ ] ไม่ได้ Push ตรงเข้า `main` (แตก Branch ตาม `CONTRIBUTING.md`)
- [ ] เช็กผลกระทบข้าม Domain (`domain-lock-impact`) และสมดุล (`balance-and-exploit-check`) แล้ว
- [ ] อัปเดต `docs/core/00-feature-map.md`, `docs/core/01-open-questions.md` และจำนวนรวมใน `docs/core/28` ให้ตรงกันแล้ว (ถ้าเกี่ยวข้อง)
- [ ] **ถ้า PR นี้เคาะ/ตัดสินใจอะไร ได้แก้ `docs/core/14` (ตัวเลข) + `docs/core/28` (เกต/Open Questions/Milestone/ประกาศมติ) ใน PR นี้แล้ว** · README แก้เฉพาะเมื่อสรุปย่อหรือลิงก์เอกสารหลักเปลี่ยน (ห้ามใส่เนื้อหางาน)
- [ ] รัน `pnpm check` ผ่านแล้ว (typecheck + vitest + verify-docs + drizzle-kit check) — แปะผลบรรทัดสรุปไว้ท้าย PR
