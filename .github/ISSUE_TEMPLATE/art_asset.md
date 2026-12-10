---
name: Art Asset (1 ชิ้นงาน)
about: เปิด 1 Issue ต่อ 1 asset — บรีฟจาก Gemini, ภาพอ้างอิง, วาดเองใน Aseprite แล้วตรวจตาม checklist
title: "[Art] "
labels: ''
assignees: ''
---

<!-- คู่มือ + prompt: docs/references/23-gemini-asset-brief-pack.md · กติกาภาพ AI: docs/references/22-ai-art-prompt-guide.md -->

## ชิ้นงาน
- ชื่อ:
- ประเภท / โฟลเดอร์: <!-- characters / tiles / buildings / interiors / items / ui / effect -->
- ใช้ที่ไหนในเกม / ฟีเจอร์ (ID):
- ผู้วาด: @
- ผู้ตรวจ (ทีม UX + อีก 1 คน):

## 1. บรีฟ (ด่าน 1 — คำตอบจาก Gemini ที่ทีม UX แก้แล้ว)
<!-- วางรายการ: ขนาด, สถานะ/เฟรม (MUST/LATER), ฤดู/กลางคืน, เลเยอร์, คำถามที่ต้องตัดสิน -->

## 2. ภาพอ้างอิง (ด่าน 2 — AI reference, ไม่ commit)
<!-- แนบภาพ 2–4 แบบ + prompt ที่ใช้ -->

## Checklist
**บรีฟ & ref**
- [ ] มีบรีฟและทีม UX อนุมัติแล้ว
- [ ] ภาพ Gemini แนบใน Issue นี้เท่านั้น และระบุว่า "AI reference"
- [ ] prompt ไม่มีชื่อเกม / ศิลปิน / แบรนด์ / ตัวละครของคนอื่น

**วาดจริง**
- [ ] วาดใหม่ใน Aseprite เอง ไม่ trace / ไม่ลดสีจากภาพ AI
- [ ] ไม่มีไฟล์ภาพ AI ใน `art/source/` หรือ `public/game/`
- [ ] ขนาดตรง grid ตามสเปก (`docs/05`) และตรงกับบรีฟ
- [ ] ใช้ palette ของทีม, เส้นขอบตามที่ทีมเลือก, ไม่มี anti-aliasing / พิกเซลกึ่งโปร่ง
- [ ] ครบทุกสถานะ / เฟรม / ทิศ ที่บรีฟติด MUST
- [ ] เลเยอร์แยกตามบรีฟ (ตัวละคร: body → pants/shoes → shirt → hair → hat → tool)
- [ ] เวอร์ชันฤดู / กลางคืน ตามบรีฟ (หรือยืนยันว่าใช้ tint/แสงแทน)

**ในเกม & ตรวจ**
- [ ] ต้นฉบับอยู่ใน `art/source/<โฟลเดอร์>/` และ export ไป `public/game/` ตาม README ของโฟลเดอร์นั้น
- [ ] วางในฉากจริงแล้วอ่านออก (บนหญ้า/ดิน, กลางวันและกลางคืน, ขยาย 3–4x)
- [ ] ทีม UX ตรวจผ่าน
- [ ] อีก 1 คนตรวจผ่าน
- [ ] ใส่ชื่อผู้วาดใน `CONTRIBUTORS.md` ตอน merge
