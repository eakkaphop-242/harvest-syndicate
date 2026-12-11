# scripts/ — สคริปต์เครื่องมือของทีม

| ไฟล์ (เพิ่มเมื่อเริ่มใช้) | หน้าที่ | เฟส |
| :--- | :--- | :--- |
| `sync-wiki.py` | สร้าง/อัปเดต [GitHub Wiki](https://github.com/eakkaphop-242/harvest-syndicate/wiki) จาก `docs/` + `README.md` (`--out <dir>` ดูตัวอย่าง, `--push` ส่งขึ้น Wiki) — Wiki เป็นสำเนาอ่านอย่างเดียว ห้ามแก้ในหน้าเว็บ | ใช้แล้ว |
| `make-cover.py` | สร้างภาพปก concept `docs/assets/cover-concept.svg` (pixel art 32px Hi-bit ชั่วคราว ไม่ใช่ Art Direction — ไม่ต้องลงอะไรเพิ่ม · ใส่ชื่อไฟล์ .png ต่อท้ายเพื่อดูตัวอย่าง ต้องมี Pillow) | ใช้แล้ว |
| `try-protocol.ts` | ลอง protocol กับ server บนเครื่อง (`pnpm dev` แล้ว `pnpm try:protocol`) — ใช้คำสั่ง `dev.*` ที่เปิดเฉพาะตอนไม่ใช่ production | ใช้แล้ว |
| `seed.ts` | ใส่ข้อมูลตั้งต้นลง DB dev (พืช ไอเทม ผู้เล่นทดสอบ) | M1 |
| `weekly-meta.sql` | รายงาน Meta รายสัปดาห์จาก `economy_ledger` / `telemetry_events` | M2 |

สคริปต์ตรวจเอกสารอยู่ที่ `.agents/skills/spec-and-feature-sync/scripts/verify-docs.py` (รันผ่าน `pnpm verify-docs`)
