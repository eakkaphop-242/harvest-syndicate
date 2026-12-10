---
name: spec-and-feature-sync
description: >-
  Use this skill whenever adding, removing, renaming, or changing the status
  of any feature or design doc in Harvest Syndicate so docs/core/00-feature-map.md,
  docs/core/28 (project status) and the docs index stay consistent, and README.md
  stays a short overview that links to them.
---

# Spec & Feature Map Synchronization

ใช้ Skill นี้ทุกครั้งที่มีการเพิ่ม/แก้/เปลี่ยนสถานะฟีเจอร์ (`A1..I6`) หรือสร้าง/ย้ายไฟล์เอกสารใน `docs/`

## ขั้นตอนการทำงาน (Steps)

1. **อัปเดตเอกสารสเปกปลายทาง (`docs/*.md`):**
   - เขียนรายละเอียดที่ชัดเจน, แยกระหว่างสิ่งที่ตัดสินใจแล้วกับส่วนที่ยังต้องถก (`ยังไม่จบ` / `ยังไม่กลม` / `ต้องทำสูตร`)
2. **อัปเดต `docs/core/00-feature-map.md`:**
   - ใช้สถานะมาตรฐาน 5 แบบเท่านั้น:
     - `ชัดระดับแนวคิด`
     - `ต้องทำสูตร`
     - `เสนอเพิ่ม`
     - `ยังไม่กลม`
     - `ยังไม่จบ`
3. **อัปเดต `docs/core/28-project-status-and-decision-log.md` (หน้าสถานะ):**
   - ข้อ 1 **สรุปจำนวนฟีเจอร์** (จำนวนรวม + แยกตามสถานะทั้ง 5) ให้ตรงกับ Feature Map
   - **ทุกครั้งที่ทีมเคาะ/ตัดสินใจเรื่องใด:** ข้อ 2 ตารางเกต (เปลี่ยนเป็น ✅), ข้อ 3 สถานะ Open Questions, ข้อ 4 Milestone, และเพิ่มสรุปสั้นในข้อ 5 ประวัติประกาศมติ (บนสุด) — ใน PR เดียวกัน ห้ามทิ้งไว้ทำทีหลัง
   - ตัวเลขฉบับเต็มอยู่ที่ `docs/core/14` ข้อ 1.1 + `src/shared/balance-config.ts`
   - เพิ่ม/ย้ายไฟล์ใน `docs/` → อัปเดตสารบัญและผังโครงสร้างใน `docs/README.md`
   - **`README.md` = หน้าภาพรวม + ลิงก์เท่านั้น** ห้ามใส่ตารางฟีเจอร์/ประกาศมติ/เนื้อหางาน · แก้เฉพาะเมื่อสรุปย่อ "สถานะตอนนี้" หรือตาราง "หาเอกสาร" เปลี่ยน (สคริปต์บังคับ ≤ 20KB + ต้องลิงก์เอกสารหลักครบ)
4. **อัปเดต `docs/core/01-open-questions.md` (ถ้ามีผลต่อ `Q1–Q10`):**
   - ปิดคำถามที่ตอบแล้วหรือเพิ่มประเด็นใหม่ที่ยังไม่จบ
5. **รันสคริปต์ตรวจสอบอัตโนมัติ (Validation Step):**
   ```bash
   python3 .agents/skills/spec-and-feature-sync/scripts/verify-docs.py
   ```
   - ต้องผ่าน (`exit code 0`) ก่อน Commit เสมอ
