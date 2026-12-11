# Contributing to Harvest Syndicate (กติกาการร่วมพัฒนา & Pull Request)

ขอบคุณที่เข้ามาช่วยพัฒนา **Harvest Syndicate** ครับ เพื่อให้เกมที่มี **57 ระบบย่อย** และเศรษฐกิจเชื่อมโยงกันไม่พังระหว่างทำร่วมกันหลายทีม/หลาย AI กรุณาทำตามกติกาด้านล่างนี้ทุกครั้ง:

---

## 1. กฎเหล็ก: ห้าม Push ตรงเข้า `main` — ต้องเปิด Pull Request (PR) เสมอ

- **ทุกงานที่ไม่ได้ทำโดยเจ้าของ Repo หลัก (รวมถึงสมาชิกทีม, ผู้ร่วมพัฒนาภายนอก, และ AI Agent ทุกตัว)** **ห้าม Push ตรงเข้า Branch `main` หรือกด Merge เองเด็ดขาด**
- ต้อง **Fork หรือแตก Branch ใหม่** จาก `main` แล้วเปิด **Pull Request (PR)** เข้ามาให้เจ้าของโปรเจกต์ตรวจสอบผลกระทบข้ามระบบและกด Merge เท่านั้น
- หากเป็น **ประเด็นที่ยังเป็นสถานะ `ยังไม่จบ` / `ยังไม่กลม` / `Q2–Q9`** แนะนำให้เปิด **GitHub Issue (`Feature RFC`)** คุยทิศทางก่อนเริ่มเขียนโค้ดจริง

---

## 2. ขั้นตอนการสร้าง PR

1. **อัปเดตและแยก Branch ตามประเภทงาน:**
   - `docs/<topic>` — เสนอ/อัปเดตสเปกใน `docs/` หรือเคาะ Open Questions
   - `feat/<domain-topic>` — พัฒนาฟีเจอร์ใหม่ (เช่น `feat/domain-b-farming`)
   - `balance/<topic>` — ปรับจูนตัวเลข Meta ประจำสัปดาห์ใน `src/shared/balance-config.ts`
   - `fix/<topic>` — แก้บั๊ก
   - **มีไอเดียใหม่แต่ยังคิดไม่จบ:** เปิด Issue แบบ **"💡 ไอเดีย"** (ป้าย `idea`) จดไว้ก่อน — ไม่ต้องแก้เอกสาร แล้วจะคัดเป็นรอบว่าเข้า MVP / หลัง MVP / ตัดทิ้ง
2. **ตรวจผลกระทบข้าม Domain ก่อนแก้ (สำคัญมาก):**
   - อ่าน [`AGENTS.md`](AGENTS.md) และ [`docs/core/13-domain-dependency-matrix.md`](docs/core/13-domain-dependency-matrix.md)
   - ใช้ Workspace Skills ใน `.agents/skills/` (`domain-structure-analyzer`, `domain-lock-impact`, `balance-and-exploit-check`, `feature-proposal` — เสนอฟีเจอร์/เคาะแบบเลือกตอบ)
   - ระบุใน PR ให้ชัดเจนว่า **กระทบ Domain ไหนบ้าง** และ **กันช่องโหว่ Alt-Account (`Q4`) ยังไง**
3. **ตรวจความตรงกันของเอกสาร:**
   - หากเพิ่ม/แก้ฟีเจอร์หรือสถานะใน `docs/core/00-feature-map.md` ต้องอัปเดตจำนวนรวมใน `docs/core/28-project-status-and-decision-log.md` ให้ตรงกัน (Skill `spec-and-feature-sync`)
   - **ถ้า PR นี้เคาะ/ตัดสินใจอะไร** (ปิด Open Question, เปลี่ยนตัวเลขหรือกติกา, เพิ่ม-ตัดฟีเจอร์, เปลี่ยน Tech Stack, เพิ่มไฟล์ `docs/`) ต้องแก้ใน PR เดียวกัน: เอกสารระบบนั้น + `docs/core/14` (ตัวเลข) + `docs/core/28` (เกต/สถานะ Open Questions/Milestone/ประกาศมติ) + `docs/README.md` (ถ้าเพิ่มไฟล์) · **README เป็นหน้าภาพรวม + ลิงก์เท่านั้น ห้ามใส่เนื้อหางาน**
   - รันคำสั่งตรวจสอบก่อน Push เสมอ (GitHub Actions ใช้ไม่ได้ — บัญชีติด billing lock จึงตรวจในเครื่องแทน):
     ```bash
     pnpm check   # typecheck + vitest + verify-docs + drizzle-kit check
     ```
     `pnpm install` ตั้ง `core.hooksPath=.githooks` ให้อัตโนมัติ → `git push` รัน `pnpm check` ก่อนทุกครั้ง (ข้ามได้ด้วย `--no-verify` ต้องบอกเหตุผลใน PR)
   - **เทส:** ไฟล์ `*.test.ts` วางข้างไฟล์ที่ทดสอบใน `src/` · ฟังก์ชันที่เกี่ยวกับเวลาให้รับ `now` เป็นพารามิเตอร์ · `pnpm test:watch` ตอนเขียน
4. **Push Branch แล้วเปิด PR เข้า `main`:**
   - กรอกรายละเอียดให้ครบตาม [`.github/pull_request_template.md`](.github/pull_request_template.md) และรอ Review ก่อน Merge

---

## 2.1 ลิขสิทธิ์ เครดิต และการนำไปใช้ต่อ

- โครงการนี้เป็นงานอาสาของเพื่อนๆ **ทำฟรี ไม่แสวงหากำไร** — ดูเงื่อนไขเต็มใน [`LICENSE`](LICENSE)
- **ผู้ที่เปิด PR และถูก Merge จะได้เครดิตใน [`CONTRIBUTORS.md`](CONTRIBUTORS.md)** และยังเป็นเจ้าของผลงานของตัวเอง การเปิด PR ถือว่ายืนยันว่าคุณสร้างผลงานเองหรือมีสิทธิ์ส่ง และยินยอมให้รวมเข้าโครงการภายใต้ `LICENSE`
- **ห้ามส่งงานที่คัดลอกมาโดยไม่มีสิทธิ์** (ภาพ เสียง ฟอนต์ โค้ด) และ **ห้ามนำผลงานของโครงการนี้ไปใช้ที่อื่น** (รวมถึงผู้ร่วมพัฒนา เมื่อจะเอาไปใช้นอกโครงการนี้) โดยไม่ขออนุญาตก่อน
- ใครที่ **ไม่ได้ร่วมพัฒนา** และอยากนำไปใช้/ต่อยอด ต้อง **ขออนุญาตก่อนเสมอ** โดยเปิด Issue เทมเพลต "ขออนุญาตใช้งาน" แล้วรอเจ้าของโครงการตอบ

## 3. กฎสำหรับไฟล์ Art / Binary & AI Agents

- **ไฟล์ภาพ/เสียง (`.aseprite`, `.png`, `.ogg`):** ต้องเก็บผ่าน **Git LFS** (ดู `.gitattributes`) ห้าม Commit ไฟล์ดิบขนาดใหญ่โดยไม่ผ่าน LFS
- **ภาพจาก AI (เจน):** ใช้เป็น concept/mood เท่านั้น — **ห้ามใช้เป็น asset ในเกมตรงๆ และห้ามใส่ชื่อเกม/ศิลปินอื่นใน prompt**; asset จริงต้องวาดใหม่ใน Aseprite ตามสเปก (ดู [`docs/references/22-ai-art-prompt-guide.md`](docs/references/22-ai-art-prompt-guide.md))
- **ทำ asset ทีละชิ้น:** เปิด Issue template **"Art Asset"** 1 ชิ้นต่อ 1 Issue — ใช้ Gemini ช่วยทำบรีฟ/ภาพอ้างอิง แล้ววาดเองและติ๊ก checklist ให้ครบก่อน merge (ดู [`docs/references/23-gemini-asset-brief-pack.md`](docs/references/23-gemini-asset-brief-pack.md))
- **AI Agents:** AI ที่ช่วยทำงานในเครื่องของผู้ร่วมทีมต้องทำตามกติกาใน [`AGENTS.md`](AGENTS.md) อย่างเคร่งครัด — ห้าม Push เข้า `main` เอง และห้ามปรับตัวเลข/ล็อกกติกาที่ยัง `ยังไม่จบ` โดยไม่ระบุในคำอธิบาย PR
