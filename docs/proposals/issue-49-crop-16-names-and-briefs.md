# ข้อเสนอ Issue #49 — คัดชื่อพืช 16 ชนิด (4 ฤดู × 4 ช่อง) + บรีฟภาพ 32px Hi-bit

> **สถานะ:** ✅ **เจ้าของงานอนุมัติรายชื่อ 16 ชนิดตามที่เสนอแล้ว (2026-12-11 · บลูเบอร์รีคงเดิม ไม่สลับเป็นพริก)** — นำลง [`docs/core/14-time-and-core-decisions.md`](../core/14-time-and-core-decisions.md) ข้อ 1.1 แล้ว · #54 ปลดบล็อก · เหลืองานภาพตามบรีฟ (เริ่มชุด Spring) · ไฟล์นี้เก็บเป็นบรีฟภาพและประวัติเหตุผลการคัด  
> *(ข้อความเดิม: ข้อเสนอ รอทีมโหวตและเจ้าของงาน OK ใน Issue [#49](https://github.com/eakkaphop-242/harvest-syndicate/issues/49))*  
> **อ้างอิงหลัก:** [`docs/core/14-time-and-core-decisions.md`](../core/14-time-and-core-decisions.md) ข้อ 1.1 · [`docs/references/27-crop-time-and-price-references.md`](../references/27-crop-time-and-price-references.md) · [`docs/references/23-gemini-asset-brief-pack.md`](../references/23-gemini-asset-brief-pack.md) · [`docs/references/22-ai-art-prompt-guide.md`](../references/22-ai-art-prompt-guide.md) · [`docs/05-art-controls-ui-spec.md`](../05-art-controls-ui-spec.md)

---

## 0. โครงที่เคาะแล้ว (ห้ามเปลี่ยนใน Issue #49)

อ้างอิงมติเจ้าของงาน (`2026-12-10`) ใน [`docs/core/14`](../core/14-time-and-core-decisions.md) ข้อ 1.1, [`docs/references/27`](../references/27-crop-time-and-price-references.md), และอัปเดตใน Issue [#49](https://github.com/eakkaphop-242/harvest-syndicate/issues/49):

- **ปฏิทิน:** `1 วันเกม = 30 นาทีจริง` · `1 เดือน = 1 วันจริง` · `1 ฤดู = 3 เดือน = 3 วันจริง` · `1 ปี = 12 เดือน = 12 วันจริง`
- **4 ช่องต่อฤดู (รวม 16 ชนิด):**

| ช่อง | เวลาโต | เมล็ด → ขาย (ฤดูปกติ) | ราคาขายฤดูหนาว (`×0.8`) | เงื่อนไขเฉพาะช่อง |
| :--- | :--- | :---: | :---: | :--- |
| **S1 เร็ว** | `30 นาทีจริง` | `10 → 30` | `24` | ผักเล็ก โตไว (หัว/ผักใบ/สมุนไพร) · ใช้เป็นเมล็ดชุดเริ่มต้น `8` เมล็ด |
| **S2 กลาง** | `4 ชม.จริง` | `50 → 150` | `120` | ผักหลักประจำฤดู |
| **S3 เก็บซ้ำ** | โตแรก `1 วันจริง` · เก็บซ้ำทุก `1 เดือน` | `150 → 120 × 3 ผล/รอบ` | `96 × 3 ผล/รอบ` | **ต้องเป็นต้น/พุ่ม/เถาที่ออกผลเป็นพวงหรือหลายลูกจริง (`3 ผล/รอบ`)** · ฤดูละ 1 ชนิด |
| **S4 ยาว** | `2 วันจริง` | `200 → 600` | `480` | พืชใหญ่ ดูมีมูลค่าสูง เหมาะปลูกทิ้งข้ามวัน |

- **ฤดูหนาว:** ต้องมีพืชทนหนาวครบทั้ง 4 ช่อง (ไม่ใช่ฤดูว่าง) ขายราคา **`×0.8`** (กำไรสุทธิ `~0.7×`)
- **คุณภาพผลผลิต:** 5 ดาว 1★–5★ (`×1 / ×1.15 / ×1.3 / ×1.5 / ×2` — มติ 2026-12-10 แทน 3 ระดับเดิม ปกติ/เงิน/ทอง) ใช้ไอคอนดาว Overlay `32×32` ชุดกลางร่วมกันทุกชนิด
- **การเน่าหลังเก็บ:** กระเป๋า `24 ชม.` ลดดาว 1 ระดับ, `48 ชม.` เน่า (ขายไม่ได้ ใช้ทำปุ๋ยได้) · คลัง/กล่องชะลอ `×0.5` · ตู้เย็นหยุดเน่า → **ต้องมีไอคอนผักเน่า (`Spoiled Crop`) 1 แบบใช้ร่วมกันทุกชนิด (หรือ Overlay)** ตามมติเพิ่มเติมใน Issue #49
- **งานภาพ (`32px Hi-bit`):** พืชเตี้ย `32×32 px`, พืชสูง `32×64 px` (ล้นขึ้นบนเท่านั้น ห้ามล้นด้านข้าง), พืชโตเต็มต้องสว่างกว่าดินแม้ตอนกลางคืน, **ไม่วาดภาพเหี่ยวจากการไม่รดน้ำ** (ดินแห้งแค่หยุดโต — ภาพเหี่ยวบนแปลงใช้เฉพาะพืชค้างแปลงตอนเปลี่ยนฤดู), ภาพจาก Gemini ใช้เป็น **reference เท่านั้น** และห้ามใส่ชื่อเกม/ศิลปิน/แบรนด์ใน prompt

---

## 1. ตารางระดมผู้สมัคร 48 ชนิด (3 ชนิดต่อช่อง × 16 ช่อง) + Collision Check

คัดผสม **ผักสากลที่จำรูปทรงได้ทันที (อย่างน้อย 1 ชนิด/ช่อง)** และ **พืชที่ผู้เล่นออฟฟิศไทยคุ้นเคย (อย่างน้อย 1 ชนิด/ช่อง)** พร้อมตรวจความเสี่ยงรูปทรง/สีชนกันที่ `32×32 px` (`⭐` = ตัวเลือกที่แนะนำเข้าชุด 16 ชนิด)

### 1.1 ฤดูใบไม้ผลิ (Spring)

| ฤดู | ช่อง | English Name | ชื่อไทย | เหตุผลที่เข้าช่อง | รูปทรง + สีหลักที่ 32px | ฤดูจริง (yes/approx) | Collision Check (32px) |
| :--- | :---: | :--- | :--- | :--- | :--- | :---: | :--- |
| Spring | S1 | ⭐ **Green Onion / Scallion** | **ต้นหอม** | ผักสวนครัวโตเร็วมาก คุ้นเคยทั้งไทยและสากล เป็นเมล็ดเริ่มต้น 30 นาทีที่ดูเป็นธรรมชาติ | พุ่มหลอดแหลมชี้ขึ้นเป็นแฉกตัว V · โคนขาว + ใบเขียวตองสว่าง (`32×32`) | `yes` | ✅ ผ่าน — ไม่มีพืชอื่นทรงพุ่มหลอดแหลมแนวตั้ง |
| Spring | S1 | Baby Bok Choy | ผักกวางตุ้งอ่อน | ผักใบโตไว คนไทยรู้จักทันทีจากอาหารจานด่วน | ทรงแจกันก้านขาวอวบ + ใบเขียวมรกต (`32×32`) | `yes` | ⚠️ ชนกับ Winter S1 หากเลือกกวางตุ้งฮ่องเต้ในฤดูหนาว |
| Spring | S1 | Spinach | ผักปวยเล้ง | ผักใบโตเร็วสากล ปลูกต้นฤดูใบไม้ผลิได้จริง | กอใบแบนสีเขียวเข้มแผ่ติดดิน (`32×32`) | `yes` | ⚠️ รูปทรงกอใบแบนไม่มีเอกลักษณ์ + สีเข้มกลืนดินตอนกลางคืน |
| Spring | S2 | ⭐ **Cabbage** | **กะหล่ำปลี** | ผักหลักยอดนิยมทั้งสากลและไทย + **ต่อยอดจากผลทดลองกะหล่ำ 5 ระยะใน [`doc 23`](../references/23-gemini-asset-brief-pack.md)** ได้ทันที | หัวกลมแป้นซ้อนกลีบใบกว้างแนบดิน · เขียวมินต์พาสเทลสว่างตรงกลาง (`32×32`) | `yes` | ✅ ผ่าน — ห้ามเลือก Cauliflower หรือ Napa Cabbage ซ้ำ |
| Spring | S2 | Potato | มันฝรั่ง | ผักหลักยอดนิยมในเกมฟาร์มสากลและคุ้นเคยในไทย | พุ่มใบเขียวมีหัวสีเนื้อโผล่โคนต้น (`32×32`) | `yes` | ⚠️ หัวสีน้ำตาลอ่อนกลืนกับสีดินเปียกที่ขนาด 32px |
| Spring | S2 | Chinese Kale | คะน้า | ผักหลักคู่ครัวไทย ปลูกได้ผลผลิตชัด | กอใบตั้งสีเขียวอมน้ำเงินเข้ม ก้านหนา (`32×32`) | `yes` | ⚠️ สีเขียวเข้มอ่านยากตอนกลางคืนและรูปทรงคล้าย Bok Choy |
| Spring | S3 | ⭐ **Strawberry** | **สตรอว์เบอร์รี** | พุ่มออกผลซ้ำเป็นกลุ่มหลายลูกจริง (`3 ผล/รอบ`) คนไทยและสากลจำทรงได้ในเสี้ยววินาที | พุ่มเตี้ยแผ่กว้างมีผลรูปหัวใจสีแดงเชอร์รี 3 ลูก + ดอกขาวจิ๋ว (`32×32`) | `yes` | ✅ ผ่าน — ห้ามเลือก Cranberry/Goji Berry ที่เป็นพุ่มเบอร์รี่แดงซ้ำ |
| Spring | S3 | Cherry Tomato | มะเขือเทศราชินี | ออกผลเป็นพวงหลายลูกชัดเจน (`3 ผล/รอบ`) คนไทยคุ้นเคยมาก | ซุ้มหลักไม้มีผลกลมสีแดงเป็นพวง (`32×64`) | `yes` | ⚠️ สีแดงชนกับ Strawberry/Red Chili หากเลือกคู่กัน |
| Spring | S3 | Yardlong Bean | ถั่วฝักยาว | พืชเถาเก็บซ้ำแบบไทยแท้ เก็บได้หลายฝักต่อรอบ | ค้างไม้ไผ่สูงมีฝักยาวห้อยตรงสีเขียว (`32×64`) | `approx` | ⚠️ รูปทรงซุ้มค้างไม้+ฝักเขียวชนกับ Winter S3 Snow Pea |
| Spring | S4 | ⭐ **Crown Melon** | **เมล่อน** | ผลไม้พรีเมียมเกรดของขวัญที่คนไทยคุ้นภาพ "ลูกแพง" สมค่า `200 → 600` | ผลกลมเกลี้ยงลายตาข่ายวางบนเถา + **ก้านรูปตัว T** เด่นด้านบน · สีครีมทองสว่าง (`32×32`) | `approx` | ✅ ผ่าน — ทรงกลมเรียบ+ก้าน T สีครีมทอง ต่างจากฟักทองพูลึกสีส้มอิฐ |
| Spring | S4 | Cauliflower | กะหล่ำดอก | พืชใหญ่ราคาสูงยอดนิยมในเกมฟาร์มสากล | หัวกลมหยักสีขาวในใบเขียวกว้าง (`32×32`) | `yes` | ⚠️ รูปทรง "หัวกลมกลางใบแผ่" ชนตรงกับ Spring S2 Cabbage |
| Spring | S4 | Taro | เผือกหอม | พืชหัวใหญ่มีมูลค่าที่คนไทยคุ้นเคย (บัวลอย/ขนมไทย) | ใบใบบอนรูปหัวใจขนาดใหญ่ (`32×64`) + หัวสีม่วงลายจุด | `approx` | ⚠️ บนแปลงเห็นแต่ใบเขียวเป็นหลัก หัวอยู่ใต้ดิน อ่านยากกว่าผลเหนือดิน |

### 1.2 ฤดูร้อน (Summer)

| ฤดู | ช่อง | English Name | ชื่อไทย | เหตุผลที่เข้าช่อง | รูปทรง + สีหลักที่ 32px | ฤดูจริง (yes/approx) | Collision Check (32px) |
| :--- | :---: | :--- | :--- | :--- | :--- | :---: | :--- |
| Summer | S1 | ⭐ **Cucumber** | **แตงกวา** | ผักโตไวประจำหน้าร้อนที่คนไทยและทั่วโลกจำรูปทรงได้ทันที | ผลทรงกระบอกโค้งวางแนวนอนลายเขียวอ่อน + **ดอกสีเหลืองสด** ปลายผล (`32×32`) | `yes` | ✅ ผ่าน — เป็นพืชเดียวที่รูปทรงหลักวางโค้งแนวนอนพร้อมดอกเหลือง |
| Summer | S1 | Water Spinach | ผักบุ้ง | ผักโตไวขวัญใจออฟฟิศไทย โตพุ่งเร็วในหน้าร้อน | กอเถาใบหัวลูกศร + ดอกแตรสีขาว-ชมพูอ่อน (`32×32`) | `yes` | ⚠️ พุ่มเตี้ย+จุดดอกขาวอาจคล้าย Strawberry ช่วงยังไม่ติดผลแดง |
| Summer | S1 | Shallot | หอมแดง | เครื่องแกงคู่ครัวไทย โตดีในอากาศร้อนแห้ง | กลุ่มหัวทรงหยดน้ำสีชมพูทองแดง 3 หัวโผล่พ้นดิน (`32×32`) | `yes` | ⚠️ รูปทรงหัวหอมกลมซ้ำกลุ่มกับ Autumn S1 Garlic และ Winter S2 Beetroot |
| Summer | S2 | ⭐ **Sweet Corn** | **ข้าวโพดหวาน** | พืชหลักหน้าร้อนทั้งสากลและไทย เพิ่มมิติความสูงให้แปลงฟาร์ม | ต้นสูงตรงใบยาว + **ฝักสีเหลืองสด 2 ฝัก** ยื่นเอียงข้างลำต้น + พู่ยอด (`32×64`) | `yes` | ✅ ผ่าน — ต้นตั้งตรงมีฝักยื่นข้าง ต่างจากข้าวหอมมะลิที่รวงโน้มโค้ง |
| Summer | S2 | Okra | กระเจี๊ยบเขียว | ผักหน้าร้อนคุ้นเคยในไทย ดอกสวยเด่น | ลำต้นตั้งมีฝักเขียวปลายแหลม + ดอกเหลืองนวล (`32×64`) | `yes` | ⚠️ ฝักเขียวเรียวเล็กอ่านชัดน้อยกว่าฝักข้าวโพดสีเหลืองที่ 32px |
| Summer | S2 | Bell Pepper | พริกหยวก | ผักหลักหน้าร้อนสากล สีสดอ่านง่าย | พุ่มเตี้ยมีผลสี่เหลี่ยมมนสีแดง/เหลืองมันวาว (`32×32`) | `yes` | ⚠️ สีแดง/เหลืองทรงพุ่มชนกับ Strawberry หรือพริกขี้หนู |
| Summer | S3 | ⭐ **Blueberry** | **บลูเบอร์รี** | พุ่มออกผลเป็นพวงหลายลูกจริง (`3 ผล/รอบ`) เพิ่ม **สีน้ำเงินโคบอลต์** ที่ไม่มีพืชอื่นซ้ำเลยทั้ง 16 ชนิด | พุ่มไม้ทรงกลมกลางมีพวงผลสีน้ำเงิน-ฟ้าสว่างแน่น 3 พวง (`32×32`) | `yes` | ✅ ผ่าน — เป็นพืชสีน้ำเงินเพียงชนิดเดียวในทั้ง 16 ชนิด! |
| Summer | S3 | Thai Bird's Eye Chili | พริกขี้หนู | ตัวเลือกสายไทยแท้ที่ออกผลดกเป็นพวงซ้ำได้ตลอดหน้าร้อน (`3 ผล/รอบ`) | พุ่มโปร่งมีเม็ดพริกโค้งปลายแหลมสีแดงเพลิง-ส้มชี้หลายเม็ด (`32×32`) | `yes` | ⚠️ สีแดงใกล้กับ Spring S3 Strawberry *(แต่เป็นตัวเลือกสลับสายไทยที่เด่นมากหากทีมโหวต)* |
| Summer | S3 | Roma Tomato | มะเขือเทศ | พืชเก็บซ้ำคลาสสิกของหน้าร้อน ออกผลเป็นพวงหลายลูก | ซุ้มหลักไม้มีผลกลมสีแดงสด 3 ลูก (`32×64`) | `yes` | ⚠️ สีแดงซ้ำกับ Strawberry |
| Summer | S4 | ⭐ **Pineapple** | **สับปะรด** | ผลไม้หน้าร้อนเอกลักษณ์ไทยและสากล รูปทรงโดดเด่นที่สุดชนิดหนึ่งในขนาด 32px | ผลรีลายตารางเพชรสีส้มอำพัน + **มงกุฎใบหนามแฉกสูง** สีเขียวอมฟ้า (`32×64`) | `yes` | ✅ ผ่าน — Silhouette ลายเพชร+มงกุฎแฉก ไม่ซ้ำกับพืชใดเลย |
| Summer | S4 | Watermelon | แตงโม | ผลไม้ใหญ่ประจำหน้าร้อนสากลและไทย | ผลรีขนาดใหญ่ลายทางสีเขียวเข้มวางบนเถา (`32×32`) | `yes` | ⚠️ เปลือกเขียวเข้มมืดง่ายตอนกลางคืน + ทรงผลกลมรีใกล้กับ Crown Melon |
| Summer | S4 | Sunflower | ดอกทานตะวัน | พืชสูงหน้าร้อนสากล ดอกใหญ่สะดุดตา | ลำต้นสูง + จานดอกสีเหลืองทองแฉกใหญ่ใจกลางสีน้ำตาล (`32×64`) | `yes` | ⚠️ สีเหลืองสด+ทรงสูงซ้อนทับโทนสีกับ Summer S2 Sweet Corn ในฤดูเดียวกัน |

### 1.3 ฤดูใบไม้ร่วง (Autumn)

| ฤดู | ช่อง | English Name | ชื่อไทย | เหตุผลที่เข้าช่อง | รูปทรง + สีหลักที่ 32px | ฤดูจริง (yes/approx) | Collision Check (32px) |
| :--- | :---: | :--- | :--- | :--- | :--- | :---: | :--- |
| Autumn | S1 | ⭐ **Garlic** | **กระเทียม** | วัตถุดิบคู่ครัวไทยและสากล หัวสีขาวงาช้างสว่างตัดดินฤดูใบไม้ร่วงชัดเจน | หัวปั้นกลีบชัดเจนสีขาวงาช้างเหลือบม่วงอ่อน + คอกลีบตั้งแหลม (`32×32`) | `yes` | ✅ ผ่าน — เป็นพืชหัวกลีบขาวเพียงชนิดเดียว (ไม่เลือก Shallot/Turnip ซ้ำ) |
| Autumn | S1 | Red Radish | แรดิช | ผักหัวโตเร็วสากล ปลูกได้ดีในอากาศเย็นใบไม้ร่วง | หัวกลมเล็กสีชมพูแดงสดปลายขาว + ใบพุ่มเล็ก (`32×32`) | `yes` | ⚠️ ทรงหัวกลมสีแดงอมชมพูชนกับ Winter S2 Beetroot |
| Autumn | S1 | Holy Basil | กะเพรา | สมุนไพรออฟฟิศไทยแท้ โตเร็วเก็บไว | พุ่มใบเขียวมีช่อดอกแหลมสีม่วงแดง (`32×32`) | `approx` | ⚠️ ช่อดอกเล็กละเอียดเกินไป อาจแตกพิกเซล/กลืนพื้นดินที่ 32px |
| Autumn | S2 | ⭐ **Jasmine Rice** | **ข้าวหอมมะลิ** | **พืชเอกลักษณ์ไทยแท้** ฤดูใบไม้ร่วงตรงกับฤดูเกี่ยวข้าวนาปี โทนทองเข้ากับบรรยากาศฤดูใบไม้ร่วงสุดๆ | กอข้าวสูงรวงหนาโน้มโค้งเป็นพวงน้ำพุ · สีทองน้ำผึ้งสว่าง (`32×64`) | `yes` | ✅ ผ่าน — รวงโน้มโค้งสีทองทั้งกอ ต่างจากข้าวโพดที่ต้นเขียวตั้งตรงมีฝักยื่นข้าง |
| Autumn | S2 | Eggplant | มะเขือม่วง | ผักหลักฤดูใบไม้ร่วงคลาสสิกในเกมฟาร์มสากลและคุ้นในไทย | พุ่มตั้งมีผลทรงหยดน้ำยาวสีม่วงมันวาว + กลีบเลี้ยงดาวเขียว (`32×32`) | `yes` | ⚠️ สีม่วงชนตรงกับ Autumn S3 Grape ในฤดูเดียวกัน |
| Autumn | S2 | Sweet Potato | มันหวานญี่ปุ่น | ของโปรดชาวออฟฟิศไทย ประจำฤดูใบไม้ร่วง | เถาใบรูปหัวใจ + หัวกระสวยโค้งสีแดงอมม่วง (`32×32`) | `yes` | ⚠️ หัวสีม่วงเข้มอยู่ติดดิน อาจกลืนสีดินชุ่มหากไม่เปิดเนื้อสีทองช่วย |
| Autumn | S3 | ⭐ **Grape** | **องุ่น** | พืชเถาเก็บซ้ำคลาสสิกฤดูใบไม้ร่วง ออกผลเป็นพวงชัดเจน (`3 ผล/รอบ`) | ซุ้มค้างไม้สูงมี **พวงองุ่นทรงสามเหลี่ยมสีม่วงสดห้อย 3 พวง** + ไฮไลต์สีลาเวนเดอร์ (`32×64`) | `yes` | ✅ ผ่าน — รูปทรงพวงสามเหลี่ยมสีม่วงบนซุ้ม ไม่ซ้ำกับพืชใดเลย |
| Autumn | S3 | Cranberry | แครนเบอร์รี | พุ่มเบอร์รี่เก็บซ้ำฤดูใบไม้ร่วงสากล | พุ่มเตี้ยใบแดงมีผลกลมสีแดงทับทิม (`32×32`) | `yes` | ⚠️ ชนเต็มๆ กับ Spring S3 Strawberry (พุ่มเตี้ยเบอร์รี่แดงเหมือนกัน) |
| Autumn | S3 | Thai Eggplant | มะเขือเปราะ | ผักแกงเขียวหวานที่คนไทยรู้จักดี ออกผลหลายลูกต่อต้น | พุ่มเตี้ยมีผลกลมลายเขียวอ่อน-ขาว 3 ลูก (`32×32`) | `approx` | ⚠️ ผลสีเขียวอ่อนกลืนกับใบตัวเองที่ขนาด 32px |
| Autumn | S4 | ⭐ **Pumpkin** | **ฟักทอง** | ราชาฤดูใบไม้ร่วงที่ทุกคนทั้งโลกและไทยจำได้ทันที สมค่าพืชใหญ่ `200 → 600` | ผลกลมแป้นขนาดใหญ่มี **ร่องพูลึก** + เถาหนวดม้วน · สีส้มอิฐสว่าง (`32×32`) | `yes` | ✅ ผ่าน — ทรงพูลึกสีส้มอิฐ ไม่ซ้ำกับ Crown Melon กลมเรียบสีครีมทอง |
| Autumn | S4 | Kabocha Squash | ฟักทองไทย/ญี่ปุ่น | ฟักทองที่คนไทยกินบ่อยที่สุด | ผลกลมแป้นผิวขรุขระสีเขียวขี้ม้าเข้ม (`32×32`) | `yes` | ⚠️ ผิวเขียวเข้มมืดเกินไปตอนกลางคืน อ่านยากกว่าฟักทองสีส้ม |
| Autumn | S4 | Giant Yam | มันเทศยักษ์ | พืชหัวใหญ่ประจำฤดูใบไม้ร่วง | พุ่มใบเถาหนา + หัวใหญ่สีม่วงน้ำตาลโผล่ดิน (`32×32`) | `yes` | ⚠️ หัวใต้ดินอ่าน Silhouette บนแปลงไม่เด่นเท่าฟักทองเหนือดิน |

### 1.4 ฤดูหนาว (Winter — พืชทนหนาว, ราคาขาย `×0.8`)

| ฤดู | ช่อง | English Name | ชื่อไทย | เหตุผลที่เข้าช่อง | รูปทรง + สีหลักที่ 32px | ฤดูจริง (yes/approx) | Collision Check (32px) |
| :--- | :---: | :--- | :--- | :--- | :--- | :---: | :--- |
| Winter | S1 | ⭐ **Bok Choy** | **ผักกวางตุ้งฮ่องเต้** | ผักใบทนหนาวแท้ คนไทยรู้จักทันที (บะหมี่/ผัดน้ำมันหอย) โคนขาวสว่างตัดดินและหิมะ | ทรงแจกัน/นาฬิกาทราย ก้านสีขาวพอร์ซเลนอวบ + ปลายใบช้อนสีเขียวมรกต (`32×32`) | `yes` | ✅ ผ่าน — ทรงแจกันก้านขาว ต่างจากหัวกลมกะหล่ำปลีและแฉกต้นหอม |
| Winter | S1 | Turnip | หัวผักกาดขาว-ม่วง | ผักหัวทนหนาวสากล โตไวในอากาศเย็น | หัวกลมสีขาวครึ่งล่าง-ม่วงครึ่งบน (`32×32`) | `yes` | ⚠️ ทรงหัวกลมชนกับ Winter S2 Beetroot และ Autumn S1 Garlic |
| Winter | S1 | Winter Spinach | ปวยเล้งหน้าหนาว | ผักใบทนน้ำค้างแข็งสากล | กอใบเรียบสีเขียวเข้มแผ่ติดดิน (`32×32`) | `yes` | ⚠️ ทรงแบนและสีมืด อ่านยากตอนกลางคืน |
| Winter | S2 | ⭐ **Beetroot** | **บีตรูต** | ผักหัวทนหนาวแท้ (อ้างอิงพืชฤดูหนาวใน [`doc 27`](../references/27-crop-time-and-price-references.md)) เติม **สีแดงทับทิม-บานเย็น** ให้หน้าหนาวไม่จืดมีแต่ขาว-เขียว | หัวลูกข่างอวบสีแดงทับทิม-บานเย็นโผล่พ้นดิน + ใบรูปหัวใจเส้นใยสีชมพูสด (`32×32`) | `yes` | ✅ ผ่าน — เป็นพืชหัวสีทับทิม-บานเย็นชนิดเดียวใน 16 ชนิด (ไม่เลือก Radish ซ้ำ) |
| Winter | S2 | Carrot | แครอท | แครอทหน้าหนาวหวานกรอบทนน้ำค้างแข็ง จำรูปทรงได้ทันที | รากกรวยเรียวยาวสีส้มสด + พุ่มใบฝอย (`32×32`) | `yes` | ⚠️ ทรงรากกรวยแนวตั้งคล้ายกับ Winter S4 Giant Daikon ในฤดูเดียวกัน |
| Winter | S2 | Broccoli | บรอกโคลี | ผักทนหนาวสากล+ไทย รูปทรงต้นไม้จิ๋วจำง่าย | หัวดอกหยักทรงร่ม/ต้นไม้จิ๋วสีเขียวมรกตบนก้านอวบ (`32×32`) | `yes` | ⚠️ ทำให้ฤดูหนาวมีพืชโทนเขียว-ขาวถึง 3 จาก 4 ชนิด สีรวมทั้งฤดูขาดความหลากหลาย |
| Winter | S3 | ⭐ **Snow Pea** | **ถั่วลันเตา** | พืชเถาทนหนาวเก็บซ้ำได้จริงและออกฝักเป็นกลุ่มหลายฝัก (`3 ผล/รอบ` · อ้างอิง [`doc 27`](../references/27-crop-time-and-price-references.md)) + คนไทยชอบกินมาก | ซุ้มไม้ทรงกระโจมสูง + **ฝักแบนรูปพระจันทร์เสี้ยวสีเขียวมะนาว 3 ฝัก** + ดอกขาว (`32×64`) | `yes` | ✅ ผ่าน — ซุ้มกระโจม+ฝักแบนโค้ง ต่างจากซุ้มสี่เหลี่ยม+พวงสามเหลี่ยมขององุ่น |
| Winter | S3 | Brussels Sprouts | กะหล่ำดาว | พืชทนหนาวสากล ออกหัวจิ๋วเรียงตามลำต้นเก็บซ้ำได้ | ลำต้นหนาสูงมีหัวกะหล่ำจิ๋วเกาะรอบลำต้น (`32×64`) | `yes` | ⚠️ คนไทยคุ้นน้อยกว่าถั่วลันเตา และทรงหัวกะหล่ำเล็กคล้าย Cabbage |
| Winter | S3 | Goji Berry | เก๋ากี้ | ไม้พุ่มทนหนาวออกผลเป็นพวงหลายลูก (สายเอเชีย) | พุ่มกิ่งโค้งมีผลรีจิ๋วสีแดงส้มเป็นพวง (`32×32`) | `yes` | ⚠️ พุ่มเบอร์รี่แดงส้มซ้ำแนวกับ Spring S3 Strawberry |
| Winter | S4 | ⭐ **Giant Daikon** | **หัวไชเท้าญี่ปุ่น** | ราชาพืชหน้าหนาวเอเชียและสากล (พืชทำเงินอันดับ 1 ของหน้าหนาวใน [`doc 27`](../references/27-crop-time-and-price-references.md)) คนไทยรู้จักทันที | หัวทรงกระบอกหนาสีขาวหิมะขนาดมหึมาโผล่สูงพ้นดิน + พุ่มใบหยักชูสูง (`32×64`) | `yes` | ✅ ผ่าน — แท่งขาวหิมะขนาดใหญ่แนวตั้ง ไม่ซ้ำกับพืชอื่น (ไม่เลือก Carrot/Radish ซ้ำ) |
| Winter | S4 | Saffron Crocus | หญ้าฝรั่น | เครื่องเทศหน้าหนาวที่แพงที่สุดในโลก สมราคาพืชยาว | ดอกถ้วย 6 กลีบสีม่วงน้ำแข็ง + เกสรเส้นสีแดงเพลิง 3 เส้น (`32×32`) | `yes` | ⚠️ เป็นดอกไม้เครื่องเทศ ผู้เล่นไทยทั่วไปอาจไม่รู้ทันทีว่าเป็นพืชอะไรเมื่อมอง 32px |
| Winter | S4 | Napa Cabbage | ผักกาดขาวปลี | ผักหัวใหญ่ทนหนาวที่คนไทยคุ้นเคยมาก (สุกี้/หมูกระทะ) | ทรงถังยาวตั้งสีครีมอ่อน-เขียวอ่อน (`32×64`) | `yes` | ⚠️ แนวผักกาด/กะหล่ำซ้ำภาพจำกับ Spring S2 Cabbage และ Winter S1 Bok Choy |

---

## 2. ชุดคัดเลือก 16 ชนิดที่แนะนำ (1 ชนิด/ช่อง — ผ่านเช็กลิสต์ครบ 100%)

**ผลตรวจเช็กลิสต์ของ Issue #49:**
- [x] **16 ชนิดหน้าตาไม่ซ้ำกันเลยที่ขนาด 32px** (ทั้งรูปทรง Silhouette และคู่สีหลัก — แยกความสูงเป็น `32×32` 10 ชนิด และ `32×64` พืชสูง 6 ชนิด)
- [x] **ช่อง S3 ทุกฤดูเป็นพืชออกผลเป็นพวง/หลายลูกจริง (`3 ผล/รอบ`):** `Strawberry` (3 ผลหัวใจ), `Blueberry` (3 พวง), `Grape` (3 พวง), `Snow Pea` (3 ฝัก/กลุ่ม)
- [x] **ฤดูหนาวมีพืชทนหนาวแท้ครบ 4 ชนิด (`×0.8`):** `Bok Choy`, `Beetroot`, `Snow Pea`, `Giant Daikon`
- [x] **สว่างกว่าดินแม้ตอนกลางคืน:** ทุกชนิดมีจุดสีสว่างหลัก (ขาว/มินต์/แดงสด/ครีมทอง/เหลือง/ฟ้าโคบอลต์/อำพัน/ม่วงลาเวนเดอร์/ส้มอิฐ/ทับทิม/มะนาว) ที่ตัดกับดินเปียกสีน้ำตาลเข้มใต้ Night Tint

| ฤดู | ช่อง | ชื่อ EN | ชื่อไทย | รูปทรง + สีหลัก 32px | ขนาด Canvas |
| :--- | :---: | :--- | :--- | :--- | :---: |
| **Spring** *(ใบไม้ผลิ)* | S1 | Green Onion (Scallion) | ต้นหอม | พุ่มหลอดแหลมชี้ขึ้นรูปตัว V · ขาวนวล + เขียวตองสว่าง | `32×32` |
| **Spring** *(ใบไม้ผลิ)* | S2 | Cabbage | กะหล่ำปลี | หัวกลมแป้นซ้อนกลีบใบกว้างแนบดิน · เขียวมินต์พาสเทล *(ต่อยอด doc 23)* | `32×32` |
| **Spring** *(ใบไม้ผลิ)* | S3 | Strawberry | สตรอว์เบอร์รี | พุ่มเตี้ยมีผลหัวใจ 3 ลูก + ดอกจิ๋ว · แดงเชอร์รีสด + ขาว | `32×32` |
| **Spring** *(ใบไม้ผลิ)* | S4 | Crown Melon | เมล่อน | ผลกลมเกลี้ยงลายตาข่าย + ก้านรูปตัว T · ครีมทองสว่าง | `32×32` |
| **Summer** *(ฤดูร้อน)* | S1 | Cucumber | แตงกวา | ผลกระบอกโค้งวางนอนลายอ่อน + ดอกปลายผล · เขียวสด + ดอกเหลือง | `32×32` |
| **Summer** *(ฤดูร้อน)* | S2 | Sweet Corn | ข้าวโพดหวาน | ต้นสูงตั้งตรงมีฝักปอกเปลือกยื่นเอียง 2 ข้าง + พู่ยอด · เหลืองทองสด | `32×64` *(สูง)* |
| **Summer** *(ฤดูร้อน)* | S3 | Blueberry | บลูเบอร์รี | พุ่มกลมออกผลเป็นพวงแน่น 3 พวง · น้ำเงินโคบอลต์ / ฟ้าสว่าง | `32×32` |
| **Summer** *(ฤดูร้อน)* | S4 | Pineapple | สับปะรด | ผลรีลายเพชร + มงกุฎใบหนามแฉกสูง · ส้มอำพันทอง + เขียวอมฟ้า | `32×64` *(สูง)* |
| **Autumn** *(ใบไม้ร่วง)* | S1 | Garlic | กระเทียม | หัวปั้นกลีบชัดเจน + คอตั้งแหลม · ขาวงาช้างเหลือบม่วงอ่อน | `32×32` |
| **Autumn** *(ใบไม้ร่วง)* | S2 | Jasmine Rice | ข้าวหอมมะลิ | กอสูงรวงหนาโน้มโค้งเป็นพวงน้ำพุ · เหลืองทองน้ำผึ้ง | `32×64` *(สูง)* |
| **Autumn** *(ใบไม้ร่วง)* | S3 | Grape | องุ่น | ซุ้มค้างไม้สูง + พวงสามเหลี่ยมห้อย 3 พวง · ม่วงสด + ไฮไลต์ลาเวนเดอร์ | `32×64` *(สูง)* |
| **Autumn** *(ใบไม้ร่วง)* | S4 | Pumpkin | ฟักทอง | ผลกลมแป้นมีร่องพูลึก + เถาหนวดม้วน · ส้มอิฐสว่าง | `32×32` |
| **Winter** *(ฤดูหนาว `×0.8`)* | S1 | Bok Choy | ผักกวางตุ้งฮ่องเต้ | ทรงแจกันก้านอวบ + ใบช้อน · ขาวพอร์ซเลน + เขียวมรกต | `32×32` |
| **Winter** *(ฤดูหนาว `×0.8`)* | S2 | Beetroot | บีตรูต | หัวลูกข่างอวบ + ใบหัวใจเส้นใยชมพู · แดงทับทิม / บานเย็นสด | `32×32` |
| **Winter** *(ฤดูหนาว `×0.8`)* | S3 | Snow Pea | ถั่วลันเตา | ซุ้มไม้ทรงกระโจม + ฝักแบนโค้ง 3 ฝัก + ดอกขาว · น้ำตาลไม้ + เขียวมะนาว | `32×64` *(สูง)* |
| **Winter** *(ฤดูหนาว `×0.8`)* | S4 | Giant Daikon | หัวไชเท้าญี่ปุ่น | หัวแท่งขาวยาวอวบมหึมาโผล่สูง + พุ่มใบหยักสูง · ขาวหิมะ + เขียวสด | `32×64` *(สูง)* |

### ฤดูเริ่มต้นที่แนะนำสำหรับ Demo (`M1`): **Spring (ฤดูใบไม้ผลิ)**

1. **อ่านง่ายและสร้างเร็วที่สุดใน M1:** พืชทั้ง 4 ชนิด (`ต้นหอม`, `กะหล่ำปลี`, `สตรอว์เบอร์รี`, `เมล่อน`) ใช้โทนสีสว่างตัดกับดินชุ่มสีเข้มได้ดีทั้งกลางวันและกลางคืน และเป็นขนาด `32×32 px` ล้วน ทำให้ทีม Art/Dev ขึ้นระบบปลูก-รดน้ำ-เก็บเกี่ยวและทดสอบวงจรชุดเริ่มต้น (`8` เมล็ดต้นหอม + `50` เหรียญ) ได้ไวที่สุดก่อนขยายไปพืชสูง `32×64` ในฤดูถัดไป
2. **ต่อยอดงานเดิมได้ทันที:** สามารถนำผลทดลองวาดกะหล่ำปลี (`Cabbage`) 5 ระยะจาก [`docs/references/23-gemini-asset-brief-pack.md`](../references/23-gemini-asset-brief-pack.md) มาวาดจริงบน Grid 32px ต่อได้เลย พร้อมให้ฟีล "วันแรกของการเปิดฟาร์ม" ที่ผู้เล่นคุ้นเคยที่สุด

---

## 3. ก้อนกติกากลางสำหรับบรีฟภาพ Gemini 32px Hi-bit (อ้างอิง `doc 23`)

> **ย้ำกฎจาก [`docs/references/22`](../references/22-ai-art-prompt-guide.md) & [`23`](../references/23-gemini-asset-brief-pack.md):** ภาพจาก Gemini ใช้เป็น **AI reference เท่านั้น** (แนบใน Issue Art Asset แล้ววาดใหม่เองใน Aseprite ห้าม commit ลง `art/source/` หรือ `public/game/` และห้ามใส่ชื่อเกม/ศิลปิน/แบรนด์ใน prompt)

### 3.1 ก้อนกติกาที่ล็อกแล้ว (Locked Rules — `doc 23` ข้อ 1.0)

แปะก้อนนี้หน้าทุก Prompt ด่าน 1 (`{TILE}` = `32`, `{OUTLINE}` = เลือก `dark 1-pixel outlines` หรือ `colored outlines, darker shade of each object` ตามที่ทีม UX เคาะบน [Art Direction Board](../art-direction/index.html)):

```text
LOCKED RULES (already decided for the whole game; do not ask about these, do not change them):
- Tiles 32x32 px; hi-bit style; characters 32x64 px inside a 64x64 canvas; scaled up 2x with nearest-neighbor; no anti-aliasing.
- Max 32 colors per asset from the team palette. Outline: {OUTLINE}. Main light from the top-left.
- Characters use paper-doll layers: base body, pants/shoes, shirt/outfit, hair, hat/accessory, held tool.
- Seasons = palette swap; day/night = tint shader + point lights. No redraw for either.
- Short crops stay inside one 32x32 tile; tall crops use 32x64 and may extend upward only; never overflow sideways.
- Crop quality has 3 tiers (normal/silver/gold) shown by one shared 32x32 badge overlay used on every item.
- Unwatered crops just pause growth (no wilting). A withered/rotten look is only for crops left in the field when the season changes.
- Ready-to-harvest must read from the crop's shape itself; sparkle effects are LATER.
- At night thieves must still tell grown crops from soil, so mature plants must stay brighter than the soil under the night tint.
- Do not add new content (new crop variants, colors, items) that is not in the asset request.
```

### 3.2 ก้อนล็อกสไตล์ (Style Block — `doc 23` ข้อ 2.1)

วางหน้าทุก Prompt ด่าน 2 (เจนภาพอ้างอิง) โดยแทน `{OUTLINE}` ด้วย `dark 1-pixel outlines` (หรือ `colored outlines, darker shade of each object` เมื่อทีม UX เคาะแล้ว):

```text
Pixel art game asset reference, 32x32 pixel grid, 3/4 top-down view (camera in front of the subject, tilted down about 30–45 degrees: we see its front side and a little of its top; NOT isometric, NOT diamond-shaped tiles, NOT straight overhead), crisp hard-edged pixels, limited palette of about 24–32 colors, {OUTLINE}, flat solid pure magenta (#FF00FF) background, no text, no watermark, centered, front-lit, readable silhouette.
Avoid: 3D render, realism, photo, blur, soft gradients, anti-aliasing, painterly texture, logos, any existing game characters or styles.
```

> **ทิปคุมชุดเดียวกัน (`doc 23` ข้อ 2.1):** เมื่อเจนชิ้นแรก (เช่น กะหล่ำปลี) ผ่านแล้ว ให้แนบภาพอ้างอิงนั้นแล้วต่อท้ายว่า `Match the palette, outline and shading of the attached image.`

### 3.3 มาตรฐานบรีฟร่วมกันของพืชทุกชนิด (ใช้ร่วมกันทั้ง 16 ชนิด)

เพื่อไม่ให้ซ้ำซ้อนในแต่ละชนิด บรีฟด่าน 1 ของพืชทั้ง 16 ชนิดยึดโครงไฟล์และสถานะกลางดังนี้:
- **ไฟล์ต้นฉบับ & Export:** 2 ไฟล์ต่อชนิดใน `art/source/` → `tiles/crop_<slug>_stages.aseprite` (แถวซ้ายไปขวา `5` เฟรมสำหรับ S1/S2/S4, และ `6` เฟรมสำหรับ S3 โดยเพิ่มเฟรม `regrowing_empty` หลังเก็บผล) และ `items/item_<slug>_icons.aseprite` (`64×32` = `2` ช่อง `32×32`: ผลผลิต + ซองเมล็ด) → export ไป `public/game/`
- **สถานะ `MUST` (M1/MVP):**
  1. `seed` (เมล็ดหว่านบนดิน) · `sprout` (ต้นกล้า) · `young` (ต้นวัยกลาง) · `mature` (ใกล้โตเต็มที่) · `ready_to_harvest` (พร้อมเก็บ — รูปทรงบอกชัดเอง)
  2. *(เฉพาะช่อง S3 เก็บซ้ำ)* `regrowing_after_harvest` (ต้น/พุ่ม/ซุ้มหลังเก็บผลแล้ว เหลือใบ/ดอกรอออกผลรอบถัดไป — `MUST`)
  3. `harvested_item` (`32×32` ไอคอนผลผลิต) · `seed_packet` (`32×32` ซองเมล็ดมีรูปพืชย่อ)
- **สถานะ `LATER`:** แอนิเมชันลมพัดโยก 2 เฟรม, ประกายวิบวับพร้อมเก็บ (ใช้ FX กลาง), เงาหยดน้ำรด
- **ห้ามวาด:** ภาพเหี่ยวจากการไม่รดน้ำ (ไม่รดแค่หยุดโต), เวอร์ชันฤดู/กลางคืน (ใช้ tint shader + point light), ป้ายคุณภาพ (ดาว) ลงบนตัวไอเทม (ใช้ overlay กลาง)
- **เลเยอร์มาตรฐานใน `.aseprite`:** `soil_ref` *(guide ปิดตอน export)* → `contact_shadow` → `back_foliage_or_trellis` → `main_body_or_stem` → `fruit_or_head` → `top_left_highlights`

---

## 4. บรีฟด่าน 1 และ Prompt ด่าน 2 — ชุดที่ 1: Spring (ฤดูเริ่มต้น Demo / M1 — หยิบทำก่อนได้ทันที)

### 4.1 Spring S1 — Green Onion / Scallion (ต้นหอม)

**บรีฟด่าน 1 (`doc 23` ข้อ 1.1):**
1. **Canvas & ไฟล์:** แปลงโต `160×32` (`5` เฟรม × `32×32` แถวเดียว) + ไอคอน `64×32` (`2` ช่อง `32×32`: กำต้นหอม + ซองเมล็ด) — รวม 2 ไฟล์ `.aseprite`
2. **สถานะ:** `MUST` 5 ระยะ (`seed` ดินมีเมล็ดดำจิ๋ว → `sprout` หน่อแหลม 2 ยอด → `young` กอใบตั้งตรงกลาง → `mature` ใบพุ่มแน่นขึ้น → `ready` พุ่มหลอด V-fan สูงเต็มช่องเห็นโคนขาวชัดที่ฐาน) + 2 ไอคอน | `LATER` ลมพัดโยก 2 เฟรม
3. **ฤดู/กลางคืน:** ใช้ tint shader ไม่วาดใหม่ — โคนขาวและปลายเขียวตองสว่าง (`#F5F7E8` / `#9AE64E`) ต้องสว่างกว่าดินเปียกชัดเจน
4. **เลเยอร์แยก:** `contact_shadow`, `white_stalk_base`, `green_tubular_blades`, `highlights`
5. **ความเสี่ยงที่ 32px:** ใบหลอดอาจบางเกินไปจนแตกเป็นเส้นขาด (ควรหนาอย่างน้อย `2–3 px` ต่อต้น) และห้ามวาดปลายใบล้นขอบซ้ายขวา
6. **คำถามเฉพาะชิ้นนี้ (≤ 3 ข้อ):** (1) ไอคอนเก็บเกี่ยวจะวาดเป็น "มัด 3 ต้นผูกเชือกฟาง" หรือ "1 ต้นเดี่ยววางเอียง"? (แนะนำมัด 3 ต้นให้อ่านทรงแน่นที่ 32px) (2) ระยะ `ready` อยากให้มีดอกตูมขาวเล็กๆ 1 ยอดไหมเพื่อช่วยแยกจากระยะ `mature`?

**Prompt ด่าน 2 — ระยะโต 5 ระยะ (Growth Stages):**
```text
Pixel art game asset reference, 32x32 pixel grid, 3/4 top-down view (camera in front of the subject, tilted down about 30–45 degrees: we see its front side and a little of its top; NOT isometric, NOT diamond-shaped tiles, NOT straight overhead), crisp hard-edged pixels, limited palette of about 24–32 colors, {OUTLINE}, flat solid pure magenta (#FF00FF) background, no text, no watermark, centered, front-lit, readable silhouette.
Avoid: 3D render, realism, photo, blur, soft gradients, anti-aliasing, painterly texture, logos, any existing game characters or styles.
Growth stages of green onion (scallion), plant only (at most a small dirt mound hugging the base; no ground tile, no square or diamond patch of soil): seed, sprout, young, mature, ready to harvest, shown left to right on 32x32. Final stage shows a crisp V-shaped fan of plump upright tubular stalks with bright white bases peeking from the soil and vivid lime-green tips that stay brighter than dark soil, staying strictly inside the 32x32 cell width.
```

**Prompt ด่าน 2 — ไอคอนผลผลิต + ซองเมล็ด (Icon Sheet):**
```text
Pixel art game asset reference, 32x32 pixel grid, 3/4 top-down view (camera in front of the subject, tilted down about 30–45 degrees: we see its front side and a little of its top; NOT isometric, NOT diamond-shaped tiles, NOT straight overhead), crisp hard-edged pixels, limited palette of about 24–32 colors, {OUTLINE}, flat solid pure magenta (#FF00FF) background, no text, no watermark, centered, front-lit, readable silhouette.
Avoid: 3D render, realism, photo, blur, soft gradients, anti-aliasing, painterly texture, logos, any existing game characters or styles.
Icon sheet on a 32x32 grid: green onion (scallion) harvested item (a neat diagonal bundle of three crisp white-and-lime scallions tied with a tiny tan band), green onion seed packet (kraft paper pouch with a bright green scallion emblem). One item per cell, strong silhouette, 1-pixel outline.
```

---

### 4.2 Spring S2 — Cabbage (กะหล่ำปลี) *(ต่อยอดผลทดลอง `doc 23`)*

**บรีฟด่าน 1 (`doc 23` ข้อ 1.1):**
1. **Canvas & ไฟล์:** แปลงโต `160×32` (`5` เฟรม × `32×32`) + ไอคอน `64×32` (`2` ช่อง `32×32`) — รวม 2 ไฟล์ `.aseprite`
2. **สถานะ:** `MUST` 5 ระยะ (`seed` → `sprout` 2 ใบกลมเล็ก → `young` ใบแผ่ 4 แฉก → `mature` เริ่มม้วนหัวตรงกลาง → `ready` หัวกลมแป้นอ้วนเต็มช่องโอบด้วยกลีบใบโค้ง) + 2 ไอคอน | `LATER` เฟรมสั่นตอนเก็บเกี่ยว
3. **ฤดู/กลางคืน:** ไม่วาดใหม่ — ใจกลางหัวใช้สีเขียวมินต์พาสเทลสว่าง (`#C8FBE0`) ไล่เฉดไปเขียวมินต์ขอบนอก เพื่อให้สว่างชัดตอนกลางคืน
4. **เลเยอร์แยก:** `contact_shadow`, `outer_cupped_leaves`, `inner_layered_head`, `highlights`
5. **ความเสี่ยงที่ 32px:** บทเรียนจากผลทดลองใน `doc 23` คือระยะสุดท้ายมักล้นขอบซ้ายขวา — ต้องเว้น margin ด้านข้างอย่างน้อย `2 px` ต่อฝั่ง และเน้นทรงซ้อนกลีบใหญ่ 3–4 ชั้นแทนลายเส้นยิบย่อย
6. **คำถามเฉพาะชิ้นนี้:** (1) โทนสีหลักจะล็อกเป็น "เขียวมินต์พาสเทล" (เย็น) เพื่อแยกขาดจาก "เขียวตอง" (อุ่น) ของต้นหอมเลยไหม?

**Prompt ด่าน 2 — ระยะโต 5 ระยะ:**
```text
Pixel art game asset reference, 32x32 pixel grid, 3/4 top-down view (camera in front of the subject, tilted down about 30–45 degrees: we see its front side and a little of its top; NOT isometric, NOT diamond-shaped tiles, NOT straight overhead), crisp hard-edged pixels, limited palette of about 24–32 colors, {OUTLINE}, flat solid pure magenta (#FF00FF) background, no text, no watermark, centered, front-lit, readable silhouette.
Avoid: 3D render, realism, photo, blur, soft gradients, anti-aliasing, painterly texture, logos, any existing game characters or styles.
Growth stages of green cabbage, plant only (at most a small dirt mound hugging the base; no ground tile, no square or diamond patch of soil): seed, sprout, young, mature, ready to harvest, shown left to right on 32x32. Final stage shows a plump layered pastel mint-green cabbage head cupped by wide scalloped outer leaves, bright pale-jade crown clearly lighter than dark soil, strictly contained inside the 32x32 tile with no horizontal overflow.
```

**Prompt ด่าน 2 — ไอคอนผลผลิต + ซองเมล็ด:**
```text
Pixel art game asset reference, 32x32 pixel grid, 3/4 top-down view (camera in front of the subject, tilted down about 30–45 degrees: we see its front side and a little of its top; NOT isometric, NOT diamond-shaped tiles, NOT straight overhead), crisp hard-edged pixels, limited palette of about 24–32 colors, {OUTLINE}, flat solid pure magenta (#FF00FF) background, no text, no watermark, centered, front-lit, readable silhouette.
Avoid: 3D render, realism, photo, blur, soft gradients, anti-aliasing, painterly texture, logos, any existing game characters or styles.
Icon sheet on a 32x32 grid: cabbage harvested item (round layered pastel mint-green cabbage head with cupped outer leaves), cabbage seed packet (kraft paper pouch with a simple mint-green cabbage emblem). One item per cell, strong silhouette, 1-pixel outline.
```

---

### 4.3 Spring S3 — Strawberry (สตรอว์เบอร์รี) *(เก็บซ้ำ `3 ผล/รอบ`)*

**บรีฟด่าน 1 (`doc 23` ข้อ 1.1):**
1. **Canvas & ไฟล์:** แปลงโต `192×32` (`6` เฟรม × `32×32`: 5 ระยะโต + 1 เฟรม `regrowing_after_harvest`) + ไอคอน `64×32` (`2` ช่อง `32×32`) — รวม 2 ไฟล์ `.aseprite`
2. **สถานะ:** `MUST` `seed` → `sprout` → `young` พุ่ม 3 แฉก → `mature` พุ่มเต็มมีดอกสีขาวจิ๋ว → `ready` พุ่มเต็มมี **ผลรูปหัวใจสีแดงเชอร์รีห้อยเด่น 3 ลูก** + ดอกขาว 1–2 ดอก → `regrowing_after_harvest` พุ่มเต็มเหลือดอกขาวไม่มีผลแดง + 2 ไอคอน | `LATER` ดอกไหว
3. **ฤดู/กลางคืน:** ไม่วาดใหม่ — ผลแดงเชอร์รีสด (`#FF3355`) + จุดไฮไลต์ชมพูอ่อนและดอกสีขาวทำให้แยกจากดินเปียกได้ชัดเจนแม้ตอนกลางคืน
4. **เลเยอร์แยก:** `contact_shadow`, `bush_leaves`, `white_blossoms`, `red_berries`, `specular_dots`
5. **ความเสี่ยงที่ 32px:** ผลเบอร์รี่บนพุ่มถ้าเล็กกว่า `6×6 px` จะกลายเป็นแค่จุดแดง — ต้องวาดให้ใหญ่พอเห็นทรงหัวใจ 3 ลูกชัดเจน (`~7×8 px` ต่อผล)
6. **คำถามเฉพาะชิ้นนี้:** (1) เฟรม `regrowing_after_harvest` จะใช้ภาพเดียวกับระยะ `mature` (พุ่มมีดอกขาว) เพื่อประหยัดงานวาดไหม? (แนะนำใช้ร่วมกันได้เลย!)

**Prompt ด่าน 2 — ระยะโต 5 ระยะ (+ เฟรมรอออกผลซ้ำ):**
```text
Pixel art game asset reference, 32x32 pixel grid, 3/4 top-down view (camera in front of the subject, tilted down about 30–45 degrees: we see its front side and a little of its top; NOT isometric, NOT diamond-shaped tiles, NOT straight overhead), crisp hard-edged pixels, limited palette of about 24–32 colors, {OUTLINE}, flat solid pure magenta (#FF00FF) background, no text, no watermark, centered, front-lit, readable silhouette.
Avoid: 3D render, realism, photo, blur, soft gradients, anti-aliasing, painterly texture, logos, any existing game characters or styles.
Growth stages of strawberry bush, plant only (at most a small dirt mound hugging the base; no ground tile, no square or diamond patch of soil): seed, sprout, young, mature (with tiny white blossoms), ready to harvest (displaying three plump bright cherry-red heart-shaped strawberries hanging visibly around the leafy mound), shown left to right on 32x32. Bright berries and white flowers read clearly against dark soil, no horizontal overflow.
```

**Prompt ด่าน 2 — ไอคอนผลผลิต + ซองเมล็ด:**
```text
Pixel art game asset reference, 32x32 pixel grid, 3/4 top-down view (camera in front of the subject, tilted down about 30–45 degrees: we see its front side and a little of its top; NOT isometric, NOT diamond-shaped tiles, NOT straight overhead), crisp hard-edged pixels, limited palette of about 24–32 colors, {OUTLINE}, flat solid pure magenta (#FF00FF) background, no text, no watermark, centered, front-lit, readable silhouette.
Avoid: 3D render, realism, photo, blur, soft gradients, anti-aliasing, painterly texture, logos, any existing game characters or styles.
Icon sheet on a 32x32 grid: strawberry harvested item (single plump bright cherry-red heart-shaped strawberry with tiny yellow seeds and crisp green calyx), strawberry seed packet (kraft paper pouch with a red strawberry emblem). One item per cell, strong silhouette, 1-pixel outline.
```

---

### 4.4 Spring S4 — Crown Melon (เมล่อน)

**บรีฟด่าน 1 (`doc 23` ข้อ 1.1):**
1. **Canvas & ไฟล์:** แปลงโต `160×32` (`5` เฟรม × `32×32`) + ไอคอน `64×32` (`2` ช่อง `32×32`) — รวม 2 ไฟล์ `.aseprite`
2. **สถานะ:** `MUST` `seed` → `sprout` → `young` เถาเลื้อยและดอกเหลืองจิ๋ว → `mature` ผลสีเขียวอ่อนขนาดกลางเริ่มขึ้นลาย → `ready` ผลกลมโตสีครีมทองลายตาข่าย + **ก้านรูปตัว T สีเขียวตั้งเด่นด้านบน** + 2 ไอคอน | `LATER` ไฮไลต์เงาวาว
3. **ฤดู/กลางคืน:** ไม่วาดใหม่ — ผลสีครีมทอง/แชมเปญ (`#F2DF95`) สว่างมากบนดินเปียก มองเห็นทันทีว่าแปลงนี้มีของแพง (`600` เหรียญ) ชวนลุ้นระบบขโมยตอนกลางคืน!
4. **เลเยอร์แยก:** `contact_shadow`, `vine_and_leaves`, `melon_sphere`, `net_pattern`, `t_stem_and_highlights`
5. **ความเสี่ยงที่ 32px:** ลายตาข่ายถ้าวาดเส้นเยอะเกินจะกลายเป็น noise — ใช้ลายกากบาทห่างๆ 3–4 จุดด้วยสีทองเข้มกว่าพื้นแค่ 1 ขั้น และเน้น **ก้านรูปตัว T** ให้ชัดเพื่อแยกจากผลกลมอื่นทันที
6. **คำถามเฉพาะชิ้นนี้:** (1) โทนสีเปลือกเมล่อนจะเลือก "ครีมทอง/แชมเปญ" (ตัดกับกะหล่ำปลีมินต์ชัดเจน) ใช่ไหม?

**Prompt ด่าน 2 — ระยะโต 5 ระยะ:**
```text
Pixel art game asset reference, 32x32 pixel grid, 3/4 top-down view (camera in front of the subject, tilted down about 30–45 degrees: we see its front side and a little of its top; NOT isometric, NOT diamond-shaped tiles, NOT straight overhead), crisp hard-edged pixels, limited palette of about 24–32 colors, {OUTLINE}, flat solid pure magenta (#FF00FF) background, no text, no watermark, centered, front-lit, readable silhouette.
Avoid: 3D render, realism, photo, blur, soft gradients, anti-aliasing, painterly texture, logos, any existing game characters or styles.
Growth stages of crown melon, plant only (at most a small dirt mound hugging the base; no ground tile, no square or diamond patch of soil): seed, sprout, young vine, mature small green fruit, ready to harvest (one large smooth round cream-gold netted melon resting on leafy vines with a crisp green T-shaped stem on top), shown left to right on 32x32. Bright champagne-gold fruit pops clearly against dark soil, staying inside 32x32 width.
```

**Prompt ด่าน 2 — ไอคอนผลผลิต + ซองเมล็ด:**
```text
Pixel art game asset reference, 32x32 pixel grid, 3/4 top-down view (camera in front of the subject, tilted down about 30–45 degrees: we see its front side and a little of its top; NOT isometric, NOT diamond-shaped tiles, NOT straight overhead), crisp hard-edged pixels, limited palette of about 24–32 colors, {OUTLINE}, flat solid pure magenta (#FF00FF) background, no text, no watermark, centered, front-lit, readable silhouette.
Avoid: 3D render, realism, photo, blur, soft gradients, anti-aliasing, painterly texture, logos, any existing game characters or styles.
Icon sheet on a 32x32 grid: crown melon harvested item (large round cream-gold netted luxury melon with an iconic green T-shaped stem handle on top), crown melon seed packet (kraft paper pouch with a cream-gold melon emblem). One item per cell, strong silhouette, 1-pixel outline.
```

---

## 5. บรีฟด่าน 1 และ Prompt ด่าน 2 — ชุดที่ 2: Summer (ฤดูร้อน)

### 5.1 Summer S1 — Cucumber (แตงกวา)

**บรีฟด่าน 1 (`doc 23` ข้อ 1.1):**
1. **Canvas & ไฟล์:** แปลงโต `160×32` (`5` เฟรม × `32×32`) + ไอคอน `64×32` (`2` ช่อง `32×32`)
2. **สถานะ:** `MUST` 5 ระยะ (`seed` → `sprout` → `young` เถาแผ่ใบกว้าง → `mature` เถาติดดอกสีเหลืองสด → `ready` เห็นผลแตงกวาโค้งวางแนวนอน 2 ผล + ดอกเหลืองปลายผล) + 2 ไอคอน | `LATER` แอนิเมชันลมพัด
3. **ฤดู/กลางคืน:** ไม่วาดใหม่ — ใช้ลายทางเขียวอ่อนสว่าง (`#B8F582`) + ดอกสีเหลืองสด (`#FFE047`) เพื่อให้ตัดกับใบเขียวและดินมืดตอนกลางคืน
4. **เลเยอร์แยก:** `contact_shadow`, `vine_leaves`, `cucumber_fruits`, `yellow_blossom`, `stripes_and_highlights`
5. **ความเสี่ยงที่ 32px:** ผลเขียวบนใบเขียวอาจกลืนกัน — แก้ด้วยการใช้ใบสีเขียวเข้มอมฟ้า + ตัวผลแตงกวาใช้สีเขียวสว่างติดลายครีม + วางดอกเหลืองไว้ปลายผล
6. **คำถามเฉพาะชิ้นนี้:** (1) ระยะ `ready` อยากให้เห็น 2 ผลวางไขว้นอน หรือ 1 ผลใหญ่โค้งเด่นกลางช่อง? (แนะนำ 1 ผลใหญ่โค้งชัด+1 ผลเล็กด้านหลังเพื่อให้ silhouette ชัด)

**Prompt ด่าน 2 — ระยะโต 5 ระยะ:**
```text
Pixel art game asset reference, 32x32 pixel grid, 3/4 top-down view (camera in front of the subject, tilted down about 30–45 degrees: we see its front side and a little of its top; NOT isometric, NOT diamond-shaped tiles, NOT straight overhead), crisp hard-edged pixels, limited palette of about 24–32 colors, {OUTLINE}, flat solid pure magenta (#FF00FF) background, no text, no watermark, centered, front-lit, readable silhouette.
Avoid: 3D render, realism, photo, blur, soft gradients, anti-aliasing, painterly texture, logos, any existing game characters or styles.
Growth stages of cucumber vine, plant only (at most a small dirt mound hugging the base; no ground tile, no square or diamond patch of soil): seed, sprout, young vine, mature flowering vine, ready to harvest (curved bright lime-striped green cucumber resting horizontally across darker broad leaves with a bright yellow star blossom at the tip), shown left to right on 32x32. Bright stripes and yellow blossom stay readable at night, no horizontal overflow.
```

**Prompt ด่าน 2 — ไอคอนผลผลิต + ซองเมล็ด:**
```text
Pixel art game asset reference, 32x32 pixel grid, 3/4 top-down view (camera in front of the subject, tilted down about 30–45 degrees: we see its front side and a little of its top; NOT isometric, NOT diamond-shaped tiles, NOT straight overhead), crisp hard-edged pixels, limited palette of about 24–32 colors, {OUTLINE}, flat solid pure magenta (#FF00FF) background, no text, no watermark, centered, front-lit, readable silhouette.
Avoid: 3D render, realism, photo, blur, soft gradients, anti-aliasing, painterly texture, logos, any existing game characters or styles.
Icon sheet on a 32x32 grid: cucumber harvested item (slightly curved vibrant green cucumber with pale-lime stripes, subtle bumps, and a tiny yellow blossom at one tip), cucumber seed packet (kraft paper pouch with a cucumber emblem). One item per cell, strong silhouette, 1-pixel outline.
```

---

### 5.2 Summer S2 — Sweet Corn (ข้าวโพดหวาน) *(พืชสูง `32×64`)*

**บรีฟด่าน 1 (`doc 23` ข้อ 1.1):**
1. **Canvas & ไฟล์:** แปลงโต `160×64` (`5` เฟรม × **`32×64`** — ครึ่งล่าง `32×32` คือโคนบนดิน, ครึ่งบน `32×32` คือส่วนต้นที่สูงขึ้นด้านบน) + ไอคอน `64×32` (`2` ช่อง `32×32`)
2. **สถานะ:** `MUST` 5 ระยะ (`seed` → `sprout` หน่อใบแหลม → `young` ต้นสูงถึงครึ่งช่องบน → `mature` ต้นสูงเต็มมีพู่เกสรยอด → `ready` ต้นสูงมี **ฝักข้าวโพดสีเหลืองทองปอกเปลือกยื่นเอียง 2 ข้าง**) + 2 ไอคอน | `LATER` พู่ยอดไหวตามลม
3. **ฤดู/กลางคืน:** ไม่วาดใหม่ — ฝักสีเหลืองเลมอนสว่าง (`#FFD43B` / `#FFF099`) สว่างเด่นมากตอนกลางคืน
4. **เลเยอร์แยก:** `contact_shadow`, `tall_stalk_and_leaves`, `tassel_top`, `yellow_corn_ears`, `kernel_highlights`
5. **ความเสี่ยงที่ 32px:** ใบข้าวโพดมักล้นขอบซ้ายขวา — ต้องโค้งปลายใบให้อยู่ในกรอบความกว้าง `32 px` เป๊ะ และใช้ Y-Sort อ้างอิงจุดฐาน (`y` ของครึ่งล่าง)
6. **คำถามเฉพาะชิ้นนี้:** (1) ระยะ `ready` จะวาดเปลือกฝักแง้มให้เห็นเมล็ดสีเหลืองชัดเลยใช่ไหม? (แนะนำแง้มเปลือก 2 ฝักเพื่อให้แยกจากระยะ `mature` ทันที)

**Prompt ด่าน 2 — ระยะโต 5 ระยะ (`32×64`):**
```text
Pixel art game asset reference, 32x32 pixel grid, 3/4 top-down view (camera in front of the subject, tilted down about 30–45 degrees: we see its front side and a little of its top; NOT isometric, NOT diamond-shaped tiles, NOT straight overhead), crisp hard-edged pixels, limited palette of about 24–32 colors, {OUTLINE}, flat solid pure magenta (#FF00FF) background, no text, no watermark, centered, front-lit, readable silhouette.
Avoid: 3D render, realism, photo, blur, soft gradients, anti-aliasing, painterly texture, logos, any existing game characters or styles.
Growth stages of tall sweet corn, plant only (at most a small dirt mound hugging the base; no ground tile, no square or diamond patch of soil): seed, sprout, young stalk, mature tall stalk with top tassel, ready to harvest (tall upright green corn stalk with two bright golden-yellow partially husked ears angling out from the sides and a pale-gold tassel on top), shown left to right on 32x64 (extending upward only, never overflowing sideways past 32px width).
```

**Prompt ด่าน 2 — ไอคอนผลผลิต + ซองเมล็ด:**
```text
Pixel art game asset reference, 32x32 pixel grid, 3/4 top-down view (camera in front of the subject, tilted down about 30–45 degrees: we see its front side and a little of its top; NOT isometric, NOT diamond-shaped tiles, NOT straight overhead), crisp hard-edged pixels, limited palette of about 24–32 colors, {OUTLINE}, flat solid pure magenta (#FF00FF) background, no text, no watermark, centered, front-lit, readable silhouette.
Avoid: 3D render, realism, photo, blur, soft gradients, anti-aliasing, painterly texture, logos, any existing game characters or styles.
Icon sheet on a 32x32 grid: sweet corn harvested item (plump bright golden-yellow corn cob with crisp pixel kernel grid and peeled-back green husk leaves), sweet corn seed packet (kraft paper pouch with a golden corn cob emblem). One item per cell, strong silhouette, 1-pixel outline.
```

---

### 5.3 Summer S3 — Blueberry (บลูเบอร์รี) *(เก็บซ้ำ `3 ผล/รอบ`)*

**บรีฟด่าน 1 (`doc 23` ข้อ 1.1):**
1. **Canvas & ไฟล์:** แปลงโต `192×32` (`6` เฟรม × `32×32`: 5 ระยะ + `regrowing_after_harvest`) + ไอคอน `64×32` (`2` ช่อง `32×32`)
2. **สถานะ:** `MUST` `seed` → `sprout` → `young` พุ่มไม้เล็ก → `mature` พุ่มกลมแน่นติดดอกกระดิ่งขาวอมฟ้า → `ready` พุ่มกลมมี **พวงบลูเบอร์รีสีน้ำเงินโคบอลต์-ฟ้าสว่างแน่น 3 พวง** → `regrowing_after_harvest` พุ่มเขียวเต็มพร้อมดอกจิ๋ว + 2 ไอคอน | `LATER` ใบไหว
3. **ฤดู/กลางคืน:** ไม่วาดใหม่ — **ข้อควรระวังพิเศษ:** สีน้ำเงินเข้มอาจมืดลงใต้ Night Tint สีน้ำเงิน! ต้องใช้ **ฟ้าโคบอลต์สว่าง (`#4D8BFF`) + ไฮไลต์ฟ้าไอซ์บลู (`#A8D5FF`)** เยอะหน่อยเพื่อให้พวงผลยังเด่นกว่าดินตอนกลางคืน
4. **เลเยอร์แยก:** `contact_shadow`, `shrub_foliage`, `berry_clusters`, `ice_blue_highlights`
5. **ความเสี่ยงที่ 32px:** ความมืดของสีน้ำเงินตอนกลางคืน (แก้ด้วยไฮไลต์ฟ้าอ่อนชัดเจน) และจัดตำแหน่งพวงผลเป็น 3 กระจุกใหญ่เพื่อสื่อถึง `3 ผล/รอบ`
6. **คำถามเฉพาะชิ้นนี้:** (1) ไอคอนผลผลิตจะวาดเป็น "1 พวง 3–4 ลูกติดใบเล็ก" (แยกจากลูกเดี่ยวของสตรอว์เบอร์รี) ใช่ไหม? (แนะนำวาดเป็นพวง 3–4 ลูก)

**Prompt ด่าน 2 — ระยะโต 5 ระยะ:**
```text
Pixel art game asset reference, 32x32 pixel grid, 3/4 top-down view (camera in front of the subject, tilted down about 30–45 degrees: we see its front side and a little of its top; NOT isometric, NOT diamond-shaped tiles, NOT straight overhead), crisp hard-edged pixels, limited palette of about 24–32 colors, {OUTLINE}, flat solid pure magenta (#FF00FF) background, no text, no watermark, centered, front-lit, readable silhouette.
Avoid: 3D render, realism, photo, blur, soft gradients, anti-aliasing, painterly texture, logos, any existing game characters or styles.
Growth stages of blueberry shrub, plant only (at most a small dirt mound hugging the base; no ground tile, no square or diamond patch of soil): seed, sprout, young leafy bush, mature rounded shrub with tiny pale-white bell blossoms, ready to harvest (rounded green bush laden with three vivid bright cobalt-blue berry clusters featuring crisp sky-blue highlights), shown left to right on 32x32. Berries must stay bright and high-contrast under dark night lighting, no horizontal overflow.
```

**Prompt ด่าน 2 — ไอคอนผลผลิต + ซองเมล็ด:**
```text
Pixel art game asset reference, 32x32 pixel grid, 3/4 top-down view (camera in front of the subject, tilted down about 30–45 degrees: we see its front side and a little of its top; NOT isometric, NOT diamond-shaped tiles, NOT straight overhead), crisp hard-edged pixels, limited palette of about 24–32 colors, {OUTLINE}, flat solid pure magenta (#FF00FF) background, no text, no watermark, centered, front-lit, readable silhouette.
Avoid: 3D render, realism, photo, blur, soft gradients, anti-aliasing, painterly texture, logos, any existing game characters or styles.
Icon sheet on a 32x32 grid: blueberry harvested item (a tight cluster of four plump bright cobalt-blue blueberries with icy sky-blue highlights and two tiny green leaves), blueberry seed packet (kraft paper pouch with a blue berry cluster emblem). One item per cell, strong silhouette, 1-pixel outline.
```

---

### 5.4 Summer S4 — Pineapple (สับปะรด) *(พืชสูง `32×64`)*

**บรีฟด่าน 1 (`doc 23` ข้อ 1.1):**
1. **Canvas & ไฟล์:** แปลงโต `160×64` (`5` เฟรม × **`32×64`**) + ไอคอน `64×32` (`2` ช่อง `32×32`)
2. **สถานะ:** `MUST` 5 ระยะ (`seed` หน่อจุกเล็ก → `sprout` ใบแฉกแหลม → `young` กอใบหนามแผ่ → `mature` ผลสับปะรดสีเขียวตั้งขึ้นตรงกลาง → `ready` ผลรีอวบสีส้มอำพันทองลายตาเพชร + **มงกุฎใบหนามแฉกชูขึ้นครึ่งบน**) + 2 ไอคอน | `LATER` ประกายสุก
3. **ฤดู/กลางคืน:** ไม่วาดใหม่ — ผลสีส้มอำพันทอง (`#FFAE2B` / `#FFE07D`) ตัดกับดินเปียกชัดเจนสุดๆ ทั้งกลางวันและกลางคืน
4. **เลเยอร์แยก:** `contact_shadow`, `base_spiky_rosette`, `amber_body`, `diamond_eyes`, `top_crown_and_highlights`
5. **ความเสี่ยงที่ 32px:** ใบฐานกอหนามมักแผ่กว้างเกิน 32px — ให้วาดใบฐานโค้งเชิดขึ้นด้านบนให้อยู่ในความกว้าง `30 px` และเน้นตาสับปะรดเป็นตารางเพชรขนาดใหญ่ชัดเจน (ไม่วาดจุดถี่เกินไป)
6. **คำถามเฉพาะชิ้นนี้:** (1) ต้องการให้สับปะรดในระยะ `ready` มีความสูงรวมราว `44–48 px` (เตี้ยกว่าข้าวโพดเล็กน้อยแต่ยังใช้ `32×64` เพื่อให้มงกุฎไม่โดนตัด) ใช่ไหม?

**Prompt ด่าน 2 — ระยะโต 5 ระยะ (`32×64`):**
```text
Pixel art game asset reference, 32x32 pixel grid, 3/4 top-down view (camera in front of the subject, tilted down about 30–45 degrees: we see its front side and a little of its top; NOT isometric, NOT diamond-shaped tiles, NOT straight overhead), crisp hard-edged pixels, limited palette of about 24–32 colors, {OUTLINE}, flat solid pure magenta (#FF00FF) background, no text, no watermark, centered, front-lit, readable silhouette.
Avoid: 3D render, realism, photo, blur, soft gradients, anti-aliasing, painterly texture, logos, any existing game characters or styles.
Growth stages of pineapple, plant only (at most a small dirt mound hugging the base; no ground tile, no square or diamond patch of soil): seed, sprout, young spiky rosette, mature green pineapple emerging in center, ready to harvest (plump golden-amber oval pineapple with bold diamond crosshatch texture and a tall spiky teal-green crown rising upward), shown left to right on 32x64 (extending upward only, never overflowing sideways past 32px width).
```

**Prompt ด่าน 2 — ไอคอนผลผลิต + ซองเมล็ด:**
```text
Pixel art game asset reference, 32x32 pixel grid, 3/4 top-down view (camera in front of the subject, tilted down about 30–45 degrees: we see its front side and a little of its top; NOT isometric, NOT diamond-shaped tiles, NOT straight overhead), crisp hard-edged pixels, limited palette of about 24–32 colors, {OUTLINE}, flat solid pure magenta (#FF00FF) background, no text, no watermark, centered, front-lit, readable silhouette.
Avoid: 3D render, realism, photo, blur, soft gradients, anti-aliasing, painterly texture, logos, any existing game characters or styles.
Icon sheet on a 32x32 grid: pineapple harvested item (plump golden-amber pineapple with crisp diamond scale pattern and bold spiky teal-green leaf crown), pineapple seed packet (kraft paper pouch with a golden pineapple emblem). One item per cell, strong silhouette, 1-pixel outline.
```

---

## 6. บรีฟด่าน 1 และ Prompt ด่าน 2 — ชุดที่ 3: Autumn (ฤดูใบไม้ร่วง)

### 6.1 Autumn S1 — Garlic (กระเทียม)

**บรีฟด่าน 1 (`doc 23` ข้อ 1.1):**
1. **Canvas & ไฟล์:** แปลงโต `160×32` (`5` เฟรม × `32×32`) + ไอคอน `64×32` (`2` ช่อง `32×32`)
2. **สถานะ:** `MUST` 5 ระยะ (`seed` กลีบลงดิน → `sprout` ยอดแบนคู่ → `young` ใบแบนชูขึ้น → `mature` โคนเริ่มโป่งขาว → `ready` หัวกระเทียมปั้นกลีบสีขาวงาช้างเหลือบม่วงอ่อนโผล่พ้นดินครึ่งหัว + คอก้านม้วนตั้ง) + 2 ไอคอน | `LATER` ลมพัด
3. **ฤดู/กลางคืน:** ไม่วาดใหม่ — หัวสีขาวงาช้าง (`#FFFDF5`) สว่างโดดเด่นมากบนดินเปียกและในตอนกลางคืน
4. **เลเยอร์แยก:** `contact_shadow`, `garlic_bulb_cloves`, `lilac_creases`, `flat_green_neck`, `highlights`
5. **ความเสี่ยงที่ 32px:** ถ้าเส้นแบ่งกลีบไม่ชัดจะดูเหมือนหัวหอมกลมธรรมดา — ต้องเน้นขอบโค้งเว้าเป็น **3 กลีบชัด** ที่ขอบนอกของหัวกระเทียมทั้งบนแปลงและบนไอคอน
6. **คำถามเฉพาะชิ้นนี้:** (1) ระยะ `ready` อยากให้ปลายก้านม้วนเป็นวงเล็กๆ (garlic scape) เพื่อให้แยกจากต้นหอมได้ทันทีแม้ดูแค่ด้านบนไหม? (แนะนำให้ม้วนเล็กน้อย!)

**Prompt ด่าน 2 — ระยะโต 5 ระยะ:**
```text
Pixel art game asset reference, 32x32 pixel grid, 3/4 top-down view (camera in front of the subject, tilted down about 30–45 degrees: we see its front side and a little of its top; NOT isometric, NOT diamond-shaped tiles, NOT straight overhead), crisp hard-edged pixels, limited palette of about 24–32 colors, {OUTLINE}, flat solid pure magenta (#FF00FF) background, no text, no watermark, centered, front-lit, readable silhouette.
Avoid: 3D render, realism, photo, blur, soft gradients, anti-aliasing, painterly texture, logos, any existing game characters or styles.
Growth stages of garlic, plant only (at most a small dirt mound hugging the base; no ground tile, no square or diamond patch of soil): seed, sprout, young flat green shoots, mature swelling white base, ready to harvest (plump sculpted ivory-white multi-clove garlic bulb with soft lilac crease accents peeking clearly above soil and a slightly curled green stem neck), shown left to right on 32x32. Bright ivory bulb reads sharply against dark soil, no horizontal overflow.
```

**Prompt ด่าน 2 — ไอคอนผลผลิต + ซองเมล็ด:**
```text
Pixel art game asset reference, 32x32 pixel grid, 3/4 top-down view (camera in front of the subject, tilted down about 30–45 degrees: we see its front side and a little of its top; NOT isometric, NOT diamond-shaped tiles, NOT straight overhead), crisp hard-edged pixels, limited palette of about 24–32 colors, {OUTLINE}, flat solid pure magenta (#FF00FF) background, no text, no watermark, centered, front-lit, readable silhouette.
Avoid: 3D render, realism, photo, blur, soft gradients, anti-aliasing, painterly texture, logos, any existing game characters or styles.
Icon sheet on a 32x32 grid: garlic harvested item (sculpted ivory-white garlic bulb with three clearly defined lobed cloves, soft lavender-cream shading, and a pointed dried neck), garlic seed packet (kraft paper pouch with an ivory garlic bulb emblem). One item per cell, strong silhouette, 1-pixel outline.
```

---

### 6.2 Autumn S2 — Jasmine Rice (ข้าวหอมมะลิ) *(พืชสูง `32×64`)*

**บรีฟด่าน 1 (`doc 23` ข้อ 1.1):**
1. **Canvas & ไฟล์:** แปลงโต `160×64` (`5` เฟรม × **`32×64`**) + ไอคอน `64×32` (`2` ช่อง `32×32`)
2. **สถานะ:** `MUST` 5 ระยะ (`seed` เมล็ดข้าวเปลือก → `sprout` กอต้นกล้าสีเขียวอ่อน → `young` กอข้าวเขียวพุ่มสูง → `mature` ออกรวงสีเขียวอมเหลือง → `ready` **กอข้าวสีทองน้ำผึ้งรวงหนาโน้มโค้งเป็นพวงน้ำพุ**) + 2 ไอคอน | `LATER` รวงไหวเป็นคลื่น
3. **ฤดู/กลางคืน:** ไม่วาดใหม่ — รวงสีทองน้ำผึ้ง-ครีม (`#F5C542` / `#FFF2AD`) สว่างเด่นมากตอนกลางคืนและตัดกับพื้นหญ้า/ดินฤดูใบไม้ร่วง
4. **เลเยอร์แยก:** `contact_shadow`, `base_straw_sheaf`, `drooping_golden_panicles`, `highlights`
5. **ความเสี่ยงที่ 32px:** ปลายรวงที่โน้มออกด้านข้างต้องโค้งกลับลงมาภายในกรอบ `32 px` ห้ามล้นช่อง! และเน้นกอหนาเต็มช่องแบบน้ำพุเพื่อไม่ให้ซ้ำกับต้นข้าวโพดที่ตั้งตรง
6. **คำถามเฉพาะชิ้นนี้:** (1) ไอคอนเก็บเกี่ยวจะวาดเป็น "ฟ่อนรวงข้าวสีทองผูกเชือกแดง/ฟาง" (สื่อถึงผลผลิตข้าวหอมมะลิชัดเจน) ใช่ไหม? (แนะนำฟ่อนรวงข้าวผูกเชือก!)

**Prompt ด่าน 2 — ระยะโต 5 ระยะ (`32×64`):**
```text
Pixel art game asset reference, 32x32 pixel grid, 3/4 top-down view (camera in front of the subject, tilted down about 30–45 degrees: we see its front side and a little of its top; NOT isometric, NOT diamond-shaped tiles, NOT straight overhead), crisp hard-edged pixels, limited palette of about 24–32 colors, {OUTLINE}, flat solid pure magenta (#FF00FF) background, no text, no watermark, centered, front-lit, readable silhouette.
Avoid: 3D render, realism, photo, blur, soft gradients, anti-aliasing, painterly texture, logos, any existing game characters or styles.
Growth stages of jasmine rice, plant only (at most a small dirt mound hugging the base; no ground tile, no square or diamond patch of soil): seed, sprout, young bright green rice clump, mature heading stalks, ready to harvest (lush tall clump of golden honey-amber rice stalks with heavy grain panicles arching gracefully downward like a golden fountain), shown left to right on 32x64 (extending upward only, never overflowing sideways past 32px width).
```

**Prompt ด่าน 2 — ไอคอนผลผลิต + ซองเมล็ด:**
```text
Pixel art game asset reference, 32x32 pixel grid, 3/4 top-down view (camera in front of the subject, tilted down about 30–45 degrees: we see its front side and a little of its top; NOT isometric, NOT diamond-shaped tiles, NOT straight overhead), crisp hard-edged pixels, limited palette of about 24–32 colors, {OUTLINE}, flat solid pure magenta (#FF00FF) background, no text, no watermark, centered, front-lit, readable silhouette.
Avoid: 3D render, realism, photo, blur, soft gradients, anti-aliasing, painterly texture, logos, any existing game characters or styles.
Icon sheet on a 32x32 grid: jasmine rice harvested item (a tied golden sheaf of drooping heavy honey-gold rice stalks bound cleanly at the waist with a small red twine), jasmine rice seed packet (kraft paper pouch with a golden rice sheaf emblem). One item per cell, strong silhouette, 1-pixel outline.
```

---

### 6.3 Autumn S3 — Grape (องุ่น) *(พืชสูง `32×64` · เก็บซ้ำ `3 ผล/รอบ`)*

**บรีฟด่าน 1 (`doc 23` ข้อ 1.1):**
1. **Canvas & ไฟล์:** แปลงโต `192×64` (`6` เฟรม × **`32×64`**: 5 ระยะ + `regrowing_after_harvest`) + ไอคอน `64×32` (`2` ช่อง `32×32`)
2. **สถานะ:** `MUST` `seed` ซุ้มไม้เปล่า+เมล็ด → `sprout` หน่อเลื้อยโคนเสา → `young` เถาพันซุ้มครึ่งความสูง → `mature` ใบองุ่นคลุมซุ้มเต็ม → `ready` ซุ้มเถาองุ่นมี **พวงองุ่นสามเหลี่ยมสีม่วงสดห้อยเด่น 3 พวง** → `regrowing_after_harvest` ซุ้มใบเต็มไม่มีพวงองุ่น + 2 ไอคอน | `LATER` ใบไหว
3. **ฤดู/กลางคืน:** ไม่วาดใหม่ — ใช้สีม่วงสด (`#9B51E0`) + ไฮไลต์สีลาเวนเดอร์สว่าง (`#DFB8FF`) บนลูกองุ่นทุกพวงเพื่อไม่ให้จมมืดตอนกลางคืน
4. **เลเยอร์แยก:** `contact_shadow`, `wooden_trellis`, `vine_foliage`, `purple_grape_bunches`, `lavender_highlights`
5. **ความเสี่ยงที่ 32px:** โครงซุ้มต้องเป็น **ซุ้มเสาคู่/คานบนทรงสี่เหลี่ยม** (ต่างจากซุ้มกระโจมสามเหลี่ยมของ Snow Pea ในฤดูหนาว) และห้ามให้คานไม้ล้นความกว้าง `30 px`
6. **คำถามเฉพาะชิ้นนี้:** (1) ซุ้มองุ่นจะเป็น obstacle เดินทะลุไม่ได้ หรือเดินเฉียดผ่านได้เหมือนพืชอื่น? *(ทีม Dev/UX ตัดสินร่วมกับ B1/G2 — งานภาพใช้ grid `32×64` เหมือนเดิม)*

**Prompt ด่าน 2 — ระยะโต 5 ระยะ (`32×64`):**
```text
Pixel art game asset reference, 32x32 pixel grid, 3/4 top-down view (camera in front of the subject, tilted down about 30–45 degrees: we see its front side and a little of its top; NOT isometric, NOT diamond-shaped tiles, NOT straight overhead), crisp hard-edged pixels, limited palette of about 24–32 colors, {OUTLINE}, flat solid pure magenta (#FF00FF) background, no text, no watermark, centered, front-lit, readable silhouette.
Avoid: 3D render, realism, photo, blur, soft gradients, anti-aliasing, painterly texture, logos, any existing game characters or styles.
Growth stages of grape trellis vine, plant only (at most a small dirt mound hugging the base; no ground tile, no square or diamond patch of soil): seed (bare rectangular wooden trellis stake), sprout, young climbing vine, mature full leafy trellis, ready to harvest (rectangular wooden trellis covered in autumn-tinted vine leaves with three distinct triangular clusters of vivid violet-purple grapes with bright lavender highlights hanging visibly), shown left to right on 32x64 (extending upward only, never overflowing sideways past 32px width).
```

**Prompt ด่าน 2 — ไอคอนผลผลิต + ซองเมล็ด:**
```text
Pixel art game asset reference, 32x32 pixel grid, 3/4 top-down view (camera in front of the subject, tilted down about 30–45 degrees: we see its front side and a little of its top; NOT isometric, NOT diamond-shaped tiles, NOT straight overhead), crisp hard-edged pixels, limited palette of about 24–32 colors, {OUTLINE}, flat solid pure magenta (#FF00FF) background, no text, no watermark, centered, front-lit, readable silhouette.
Avoid: 3D render, realism, photo, blur, soft gradients, anti-aliasing, painterly texture, logos, any existing game characters or styles.
Icon sheet on a 32x32 grid: grape harvested item (full triangular bunch of glossy vivid violet-purple grapes with bright lavender highlights and a tiny brown woody stem with one curled leaf), grape seed packet (kraft paper pouch with a purple grape bunch emblem). One item per cell, strong silhouette, 1-pixel outline.
```

---

### 6.4 Autumn S4 — Pumpkin (ฟักทอง)

**บรีฟด่าน 1 (`doc 23` ข้อ 1.1):**
1. **Canvas & ไฟล์:** แปลงโต `160×32` (`5` เฟรม × `32×32`) + ไอคอน `64×32` (`2` ช่อง `32×32`)
2. **สถานะ:** `MUST` 5 ระยะ (`seed` → `sprout` → `young` เถาแผ่ใบใหญ่ → `mature` ผลฟักทองดิบสีเขียว-ส้มอ่อน → `ready` **ฟักทองใหญ่กลมแป้นร่องพูลึกสีส้มอิฐสด** + ขั้วหนาม้วน + หนวดเถา) + 2 ไอคอน | `LATER` ประกายสุก
3. **ฤดู/กลางคืน:** ไม่วาดใหม่ — สีส้มอิฐสด (`#F26419`) + ไฮไลต์ส้มอำพัน (`#FFB35C`) สว่างชัดมากบนดินมืดตอนกลางคืน
4. **เลเยอร์แยก:** `contact_shadow`, `vine_and_leaves`, `pumpkin_ribs`, `curly_stem`, `highlights`
5. **ความเสี่ยงที่ 32px:** ต้องวาดรอยเว้าพูด้านบนและล่าง (3–5 พู) ให้ชัดที่ขอบนอกเพื่อแยกจากความกลมเรียบของ Crown Melon และเว้นขอบซ้ายขวา `2 px` ไม่ให้ล้นช่อง
6. **คำถามเฉพาะชิ้นนี้:** (1) ขั้วฟักทองอยากให้เป็นขั้วน้ำตาลโค้งงอหนา (ดูแกร่งและต่างจากก้าน T สีเขียวของเมล่อน) ใช่ไหม? (แนะนำขั้วน้ำตาลโค้งหนา!)

**Prompt ด่าน 2 — ระยะโต 5 ระยะ:**
```text
Pixel art game asset reference, 32x32 pixel grid, 3/4 top-down view (camera in front of the subject, tilted down about 30–45 degrees: we see its front side and a little of its top; NOT isometric, NOT diamond-shaped tiles, NOT straight overhead), crisp hard-edged pixels, limited palette of about 24–32 colors, {OUTLINE}, flat solid pure magenta (#FF00FF) background, no text, no watermark, centered, front-lit, readable silhouette.
Avoid: 3D render, realism, photo, blur, soft gradients, anti-aliasing, painterly texture, logos, any existing game characters or styles.
Growth stages of pumpkin, plant only (at most a small dirt mound hugging the base; no ground tile, no square or diamond patch of soil): seed, sprout, young spreading vine, mature unripe green-orange gourd, ready to harvest (wide plump deeply-ribbed vibrant burnt-orange pumpkin with a chunky twisted woody brown stem and curled green tendril), shown left to right on 32x32. Warm orange highlights stay bright against dark soil, no horizontal overflow.
```

**Prompt ด่าน 2 — ไอคอนผลผลิต + ซองเมล็ด:**
```text
Pixel art game asset reference, 32x32 pixel grid, 3/4 top-down view (camera in front of the subject, tilted down about 30–45 degrees: we see its front side and a little of its top; NOT isometric, NOT diamond-shaped tiles, NOT straight overhead), crisp hard-edged pixels, limited palette of about 24–32 colors, {OUTLINE}, flat solid pure magenta (#FF00FF) background, no text, no watermark, centered, front-lit, readable silhouette.
Avoid: 3D render, realism, photo, blur, soft gradients, anti-aliasing, painterly texture, logos, any existing game characters or styles.
Icon sheet on a 32x32 grid: pumpkin harvested item (wide squat deeply-ribbed bright burnt-orange pumpkin with a thick curved woody brown stem), pumpkin seed packet (kraft paper pouch with an orange pumpkin emblem). One item per cell, strong silhouette, 1-pixel outline.
```

---

## 7. บรีฟด่าน 1 และ Prompt ด่าน 2 — ชุดที่ 4: Winter (ฤดูหนาว — พืชทนหนาว `×0.8`)

### 7.1 Winter S1 — Bok Choy (ผักกวางตุ้งฮ่องเต้)

**บรีฟด่าน 1 (`doc 23` ข้อ 1.1):**
1. **Canvas & ไฟล์:** แปลงโต `160×32` (`5` เฟรม × `32×32`) + ไอคอน `64×32` (`2` ช่อง `32×32`)
2. **สถานะ:** `MUST` 5 ระยะ (`seed` → `sprout` ใบคู่จิ๋ว → `young` กอใบตั้งสีเขียวอ่อน → `mature` ก้านขาวเริ่มอวบตั้งเป็นทรงแจกัน → `ready` **ทรงแจกัน/นาฬิกาทราย ก้านขาวพอร์ซเลนอวบแน่น + ปลายใบช้อนเขียวมรกตเงา**) + 2 ไอคอน | `LATER` เกล็ดน้ำค้าง
3. **ฤดู/กลางคืน:** ไม่วาดใหม่ — ก้านสีขาวพอร์ซเลน (`#FAFDF7`) ตรงครึ่งล่างสะท้อนแสงชัดมากบนดินเปียกตอนกลางคืน
4. **เลเยอร์แยก:** `contact_shadow`, `porcelain_white_stalks`, `emerald_spoon_leaves`, `gloss_highlights`
5. **ความเสี่ยงที่ 32px:** ต้องทำให้ "เอวคอดของทรงแจกัน" และความตัดกันระหว่างก้านสีขาวอวบกับปลายใบเขียวมรกตชัด เพื่อไม่ให้มองไกลๆ แล้วคล้ายกะหล่ำปลี
6. **คำถามเฉพาะชิ้นนี้:** (1) ไอคอนเก็บเกี่ยวจะวางตั้งตรงทรงแจกันเต็มกรอบ `32×32` (หรือวางเอียง 30 องศา)? (แนะนำวางเอียง 20–30 องศาให้เห็นทั้งฐานขาวและปลายใบช้อนชัด)

**Prompt ด่าน 2 — ระยะโต 5 ระยะ:**
```text
Pixel art game asset reference, 32x32 pixel grid, 3/4 top-down view (camera in front of the subject, tilted down about 30–45 degrees: we see its front side and a little of its top; NOT isometric, NOT diamond-shaped tiles, NOT straight overhead), crisp hard-edged pixels, limited palette of about 24–32 colors, {OUTLINE}, flat solid pure magenta (#FF00FF) background, no text, no watermark, centered, front-lit, readable silhouette.
Avoid: 3D render, realism, photo, blur, soft gradients, anti-aliasing, painterly texture, logos, any existing game characters or styles.
Growth stages of bok choy, plant only (at most a small dirt mound hugging the base; no ground tile, no square or diamond patch of soil): seed, sprout, young leafy rosette, mature upright stalks, ready to harvest (compact vase-shaped bok choy with chunky luminous porcelain-white curved stalks flaring into glossy dark-emerald spoon-shaped leaves), shown left to right on 32x32. Bright white stalk base contrasts strongly with dark soil, no horizontal overflow.
```

**Prompt ด่าน 2 — ไอคอนผลผลิต + ซองเมล็ด:**
```text
Pixel art game asset reference, 32x32 pixel grid, 3/4 top-down view (camera in front of the subject, tilted down about 30–45 degrees: we see its front side and a little of its top; NOT isometric, NOT diamond-shaped tiles, NOT straight overhead), crisp hard-edged pixels, limited palette of about 24–32 colors, {OUTLINE}, flat solid pure magenta (#FF00FF) background, no text, no watermark, centered, front-lit, readable silhouette.
Avoid: 3D render, realism, photo, blur, soft gradients, anti-aliasing, painterly texture, logos, any existing game characters or styles.
Icon sheet on a 32x32 grid: bok choy harvested item (crisp hourglass vase-shaped bok choy with plump porcelain-white stalks and glossy emerald spoon leaves tilted slightly), bok choy seed packet (kraft paper pouch with a white-and-emerald bok choy emblem). One item per cell, strong silhouette, 1-pixel outline.
```

---

### 7.2 Winter S2 — Beetroot (บีตรูต)

**บรีฟด่าน 1 (`doc 23` ข้อ 1.1):**
1. **Canvas & ไฟล์:** แปลงโต `160×32` (`5` เฟรม × `32×32`) + ไอคอน `64×32` (`2` ช่อง `32×32`)
2. **สถานะ:** `MUST` 5 ระยะ (`seed` → `sprout` หน่อก้านชมพู → `young` ใบหัวใจเล็กก้านบานเย็น → `mature` พุ่มใบสูงเส้นใยชมพูเด่น → `ready` **หัวลูกข่างสีแดงทับทิม-บานเย็นอวบโผล่พ้นดินครึ่งหัว + พุ่มใบหัวใจเส้นใยชมพูสด**) + 2 ไอคอน | `LATER` ลมพัด
3. **ฤดู/กลางคืน:** ไม่วาดใหม่ — อย่าใช้แดงเลือดหมูมืดเกินไป! ให้ใช้ **แดงทับทิม-บานเย็นสด (`#D9296A`) + ไฮไลต์ชมพูสว่าง (`#FF85B3`)** เพื่อให้หัวบีตรูตสว่างตัดดินตอนกลางคืน
4. **เลเยอร์แยก:** `contact_shadow`, `ruby_beet_bulb`, `pink_veined_leaves`, `highlights`
5. **ความเสี่ยงที่ 32px:** หากหัวบีตรูตจมดินมากเกินไปจะเห็นแค่ใบ — ต้องดันหัวสีทับทิมให้โผล่พ้นดินอย่างน้อย `10–12 px` ในระยะ `ready`
6. **คำถามเฉพาะชิ้นนี้:** (1) ไอคอนเก็บเกี่ยวจะโชว์หัวบีตรูตพร้อมหางรากแหลมเล็กๆ + ยอดใบสั้น 2–3 ใบ (ให้ทรงลูกข่างชัด 100%) ใช่ไหม?

**Prompt ด่าน 2 — ระยะโต 5 ระยะ:**
```text
Pixel art game asset reference, 32x32 pixel grid, 3/4 top-down view (camera in front of the subject, tilted down about 30–45 degrees: we see its front side and a little of its top; NOT isometric, NOT diamond-shaped tiles, NOT straight overhead), crisp hard-edged pixels, limited palette of about 24–32 colors, {OUTLINE}, flat solid pure magenta (#FF00FF) background, no text, no watermark, centered, front-lit, readable silhouette.
Avoid: 3D render, realism, photo, blur, soft gradients, anti-aliasing, painterly texture, logos, any existing game characters or styles.
Growth stages of beetroot, plant only (at most a small dirt mound hugging the base; no ground tile, no square or diamond patch of soil): seed, sprout with pink stems, young leafy tuft, mature heart-shaped leaves with bright magenta veins, ready to harvest (plump bright ruby-magenta beetroot bulb peeking boldly halfway out of the soil topped by upright green leaves with vivid pink stems and veins), shown left to right on 32x32. Bright pink highlights keep it clearly visible at night, no horizontal overflow.
```

**Prompt ด่าน 2 — ไอคอนผลผลิต + ซองเมล็ด:**
```text
Pixel art game asset reference, 32x32 pixel grid, 3/4 top-down view (camera in front of the subject, tilted down about 30–45 degrees: we see its front side and a little of its top; NOT isometric, NOT diamond-shaped tiles, NOT straight overhead), crisp hard-edged pixels, limited palette of about 24–32 colors, {OUTLINE}, flat solid pure magenta (#FF00FF) background, no text, no watermark, centered, front-lit, readable silhouette.
Avoid: 3D render, realism, photo, blur, soft gradients, anti-aliasing, painterly texture, logos, any existing game characters or styles.
Icon sheet on a 32x32 grid: beetroot harvested item (plump top-shaped bright ruby-magenta beetroot with a short tapered root tail and three crisp magenta-veined green leaves on top), beetroot seed packet (kraft paper pouch with a ruby beetroot emblem). One item per cell, strong silhouette, 1-pixel outline.
```

---

### 7.3 Winter S3 — Snow Pea (ถั่วลันเตา) *(พืชสูง `32×64` · เก็บซ้ำ `3 ผล/รอบ`)*

**บรีฟด่าน 1 (`doc 23` ข้อ 1.1):**
1. **Canvas & ไฟล์:** แปลงโต `192×64` (`6` เฟรม × **`32×64`**: 5 ระยะ + `regrowing_after_harvest`) + ไอคอน `64×32` (`2` ช่อง `32×32`)
2. **สถานะ:** `MUST` `seed` ไม้กระโจมเปล่า+เมล็ด → `sprout` หน่อเลื้อยฐานกระโจม → `young` เถาพันขึ้นครึ่งกระโจม → `mature` เถาเต็มกระโจมมีดอกถั่วสีขาวอมม่วงอ่อน → `ready` กระโจมเถาเขียวมี **ฝักถั่วลันเตาแบนรูปพระจันทร์เสี้ยวสีเขียวมะนาวสว่างห้อยชัด 3 ฝัก+** + ดอกขาว → `regrowing_after_harvest` กระโจมเถามีดอกขาวไม่มีฝัก + 2 ไอคอน | `LATER` ดอกไหว
3. **ฤดู/กลางคืน:** ไม่วาดใหม่ — ฝักสีเขียวมะนาวพาสเทล (`#B5F768`) และดอกสีขาวมุก (`#FFFFFF`) สว่างตัดกับไม้กระโจมสีน้ำตาลอุ่นและดินมืด
4. **เลเยอร์แยก:** `contact_shadow`, `teepee_wooden_poles`, `vine_foliage`, `white_pea_blossoms`, `lime_crescent_pods`, `highlights`
5. **ความเสี่ยงที่ 32px:** ต้องใช้ **ซุ้มกระโจมสามเหลี่ยมปลายแหลม** (3 ไม้ผูกยอด) เพื่อแยกทรง Silhouette ขาดจากซุ้มคานสี่เหลี่ยมขององุ่นในฤดูใบไม้ร่วง
6. **คำถามเฉพาะชิ้นนี้:** (1) ไอคอนเก็บเกี่ยวจะวาดเป็น "ชุด 3 ฝักแบนโค้งเรียงซ้อนกัน" (แยกจากแตงกวาที่เป็นแท่งกลมเดี่ยวทันที) ใช่ไหม? (แนะนำชุด 2–3 ฝักแบนโค้ง!)

**Prompt ด่าน 2 — ระยะโต 5 ระยะ (`32×64`):**
```text
Pixel art game asset reference, 32x32 pixel grid, 3/4 top-down view (camera in front of the subject, tilted down about 30–45 degrees: we see its front side and a little of its top; NOT isometric, NOT diamond-shaped tiles, NOT straight overhead), crisp hard-edged pixels, limited palette of about 24–32 colors, {OUTLINE}, flat solid pure magenta (#FF00FF) background, no text, no watermark, centered, front-lit, readable silhouette.
Avoid: 3D render, realism, photo, blur, soft gradients, anti-aliasing, painterly texture, logos, any existing game characters or styles.
Growth stages of snow pea vine, plant only (at most a small dirt mound hugging the base; no ground tile, no square or diamond patch of soil): seed (bare conical wooden teepee tripod poles), sprout, young climbing vine, mature vine with tiny white pea blossoms, ready to harvest (tall conical wooden teepee covered in frost-hardy vine displaying three bright pastel-lime flat crescent snow pea pods and tiny white blossoms), shown left to right on 32x64 (extending upward only, never overflowing sideways past 32px width).
```

**Prompt ด่าน 2 — ไอคอนผลผลิต + ซองเมล็ด:**
```text
Pixel art game asset reference, 32x32 pixel grid, 3/4 top-down view (camera in front of the subject, tilted down about 30–45 degrees: we see its front side and a little of its top; NOT isometric, NOT diamond-shaped tiles, NOT straight overhead), crisp hard-edged pixels, limited palette of about 24–32 colors, {OUTLINE}, flat solid pure magenta (#FF00FF) background, no text, no watermark, centered, front-lit, readable silhouette.
Avoid: 3D render, realism, photo, blur, soft gradients, anti-aliasing, painterly texture, logos, any existing game characters or styles.
Icon sheet on a 32x32 grid: snow pea harvested item (three crisp flat crescent-shaped bright pastel-lime snow pea pods fanned together showing subtle pea bumps), snow pea seed packet (kraft paper pouch with a lime snow pea pods emblem). One item per cell, strong silhouette, 1-pixel outline.
```

---

### 7.4 Winter S4 — Giant Daikon (หัวไชเท้าญี่ปุ่น / ไชเท้าหิมะ) *(พืชสูง `32×64`)*

**บรีฟด่าน 1 (`doc 23` ข้อ 1.1):**
1. **Canvas & ไฟล์:** แปลงโต `160×64` (`5` เฟรม × **`32×64`**) + ไอคอน `64×32` (`2` ช่อง `32×32`)
2. **สถานะ:** `MUST` 5 ระยะ (`seed` → `sprout` → `young` พุ่มใบหยักแผ่ → `mature` ไหล่หัวสีขาวอมเขียวเริ่มดันดินขึ้น → `ready` **หัวไชเท้าสีขาวหิมะขนาดมหึมาอวบสูงโผล่พ้นดินครึ่งต้น + พุ่มใบหยักเขียวสดชูสูงขึ้นครึ่งบน**) + 2 ไอคอน | `LATER` ประกายหิมะ
3. **ฤดู/กลางคืน:** ไม่วาดใหม่ — หัวสีขาวหิมะ (`#FFFFFF` / `#E3F2FA` เงาฟ้าอ่อน) สว่างที่สุดในบรรดาพืชฤดูหนาวทั้งหมด มองออกทันทีทั้งกลางวันและกลางคืน!
4. **เลเยอร์แยก:** `contact_shadow`, `giant_snow_daikon_body`, `pale_green_shoulder`, `tall_jagged_leaves`, `highlights`
5. **ความเสี่ยงที่ 32px:** ระวังอย่าให้เหมือนกวางตุ้งฮ่องเต้ — กวางตุ้งเตี้ยเป็นทรงแจกันใน `32×32` ส่วนหัวไชเท้าญี่ปุ่นเป็น **แท่งขาวอวบตันไร้ก้านแยก + พุ่มใบหยักชูสูงใน `32×64`** และไอคอนเป็นหัวไชเท้ายาวเรียวปลายแหลมวางทแยงเต็มช่อง
6. **คำถามเฉพาะชิ้นนี้:** (1) ไหล่ด้านบนของหัวไชเท้าจะแต้มสีเขียวอ่อนบางๆ (เหมือนไชเท้าญี่ปุ่นจริง) เพื่อเพิ่มมิติให้แท่งสีขาวไม่แบนใช่ไหม? (แนะนำแต้มเขียวอ่อนช่วงไหล่!)

**Prompt ด่าน 2 — ระยะโต 5 ระยะ (`32×64`):**
```text
Pixel art game asset reference, 32x32 pixel grid, 3/4 top-down view (camera in front of the subject, tilted down about 30–45 degrees: we see its front side and a little of its top; NOT isometric, NOT diamond-shaped tiles, NOT straight overhead), crisp hard-edged pixels, limited palette of about 24–32 colors, {OUTLINE}, flat solid pure magenta (#FF00FF) background, no text, no watermark, centered, front-lit, readable silhouette.
Avoid: 3D render, realism, photo, blur, soft gradients, anti-aliasing, painterly texture, logos, any existing game characters or styles.
Growth stages of giant winter daikon radish, plant only (at most a small dirt mound hugging the base; no ground tile, no square or diamond patch of soil): seed, sprout, young jagged green rosette, mature thick pale shoulder peeking out, ready to harvest (massive plump snow-white cylindrical daikon root rising boldly out of the soil with a subtle pale-green top shoulder and a tall lush crown of jagged bright-green leaves), shown left to right on 32x64 (extending upward only, never overflowing sideways past 32px width).
```

**Prompt ด่าน 2 — ไอคอนผลผลิต + ซองเมล็ด:**
```text
Pixel art game asset reference, 32x32 pixel grid, 3/4 top-down view (camera in front of the subject, tilted down about 30–45 degrees: we see its front side and a little of its top; NOT isometric, NOT diamond-shaped tiles, NOT straight overhead), crisp hard-edged pixels, limited palette of about 24–32 colors, {OUTLINE}, flat solid pure magenta (#FF00FF) background, no text, no watermark, centered, front-lit, readable silhouette.
Avoid: 3D render, realism, photo, blur, soft gradients, anti-aliasing, painterly texture, logos, any existing game characters or styles.
Icon sheet on a 32x32 grid: giant daikon harvested item (long plump snow-white tapered daikon radish placed diagonally with a subtle pale-green shoulder and lively jagged green leaf crown), giant daikon seed packet (kraft paper pouch with a white daikon radish emblem). One item per cell, strong silhouette, 1-pixel outline.
```

---

## 8. ชิ้นงานใช้ร่วมกันทุกพืช (Shared Crop Assets — รวมไอคอนผักเน่าตามมติ Issue #49)

### 8.1 ไอคอนผักเน่า (`Spoiled Crop` — ใช้ร่วมกันทุกชนิด + ตัวเลือก Overlay)

> **อัปเดต 2026-12-14:** แยกเป็นชิ้นละรูปแทนแผ่นรวม `96×32` · **ใช้ prompt จาก `pnpm art:prompt 105` (หรือใน issue #105)** แทน prompt ด้านล่าง · ช่อง 1 = `ผักเน่า`, ช่อง 3 = `ผักเหี่ยว` (เพิ่ม `ถุงปุ๋ยหมัก` จาก #107) · ช่อง 2 (ป้ายใกล้เน่า) วาดด้วย `pnpm badges` แล้ว · ส่ง PNG ไม่ใช่ `.aseprite`

> อ้างอิงคอมเมนต์เจ้าของงานใน Issue [#49](https://github.com/eakkaphop-242/harvest-syndicate/issues/49#issuecomment-7580295220): *"เพิ่มจากมติผักเน่า (2026-12-10): ผักที่เก็บแล้วเน่าได้ → นอกจากไอคอนผักและซองเมล็ด ต้องมีไอคอนผักเน่า 1 แบบใช้ร่วมกันทุกชนิด (หรือ overlay) ด้วย"*

**บรีฟด่าน 1 (`doc 23` ข้อ 1.1):**
1. **Canvas & ไฟล์:** `96×32` (`3` ช่อง `32×32` ในไฟล์เดียว `art/source/items/item_crop_spoilage_shared.aseprite`):
   - **ช่องที่ 1 (`MUST`) — `spoiled_crop_item` (ไอคอนไอเทมผักเน่าใช้ร่วมกันทุกชนิด):** ใช้เมื่อผักครบ `48 ชม.จริง` ในกระเป๋า (หรือ `96 ชม.` ในคลัง) และเปลี่ยนสถานะเป็นไอเทม **"ผักเน่า" (ขายไม่ได้ · ใช้ทำปุ๋ยได้)** — วาดเป็นก้อนผักเหี่ยวแฉะสีเขียวมะกอกคล้ำ-ม่วงหม่น มีรอยช้ำและเส้นกลิ่น/แมลงวันจิ๋ว `2` จุดชัดเจน (น่ารักแนว Cozy ไม่สยอง)
   - **ช่องที่ 2 (`MUST` ทางเลือก Overlay สำหรับ UX) — `spoiled_overlay_badge` (`32×32` พื้นโปร่งใส):** สัญลักษณ์มุมขวาบน/ล่าง (เช่น เมฆกลิ่นสีเขียวคล้ำ + หยดช้ำ) สำหรับแปะทับไอคอนผักเดิมกรณีทีม UX อยากให้ผู้เล่นยังจำได้ว่าเป็นผักชนิดใดที่เน่า หรือใช้เตือนสถานะ **"ใกล้เน่า / ลดดาว (`24 ชม.`)"**
   - **ช่องที่ 3 (`MUST` ตาม `doc 23` ข้อ 1.0) — `field_withered_season_end` (`32×32`):** ภาพต้นพืชเหี่ยวแห้งบนแปลง **ใช้เฉพาะกรณีค้างแปลงข้ามฤดูครบผ่อนผัน `24 ชม.` แล้วเหี่ยวเป็นปุ๋ย** (ไม่ใช่จากการไม่รดน้ำ!) ใช้ร่วมกันทุกพืช
2. **สถานะ:** `MUST` ทั้ง 3 ช่อง (เลือกใช้ช่อง 1 เป็นไอเทมผักเน่าหลัก และช่อง 2 เป็น Overlay เตือนลดดาว/เน่าได้พร้อมกัน) | `LATER` แอนิเมชันเส้นกลิ่นลอย 2 เฟรม
3. **ฤดู/กลางคืน:** ช่อง 1–2 เป็น UI/Inventory icon ไม่โดน night tint · ช่อง 3 ใช้ tint shader ตามแปลง (ใช้สีน้ำตาลฟางอ่อน-เทาอุ่นให้ยังแยกออกจากดินเปล่าได้)
4. **เลเยอร์แยก:** `mushy_base`, `wilted_leaves`, `bruise_spots`, `stink_lines_and_flies`
5. **ความเสี่ยงที่ 32px:** ถ้าใช้สีน้ำตาลมืดล้วนจะดูเหมือนก้อนดิน/ปุ๋ยหรือจมพื้นช่องกระเป๋า — ให้ใช้สี **เขียวอมเหลืองหม่น (`#8B9949`) + แต้มม่วงช้ำ (`#6E5278`) + เส้นกลิ่นเขียวสว่างบางๆ (`#B8D957`)** เพื่อให้รู้ทันทีว่าเป็น "ของเน่า" และแยกจาก "ถุงปุ๋ย" ได้ขาด
6. **คำถามเฉพาะชิ้นนี้:** (1) ทีม UX/Dev อยากให้ผักเน่าในกระเป๋ากลายเป็นไอเทมกลาง `spoiled_crop` 1 ช่อง (ประหยัดช่องกระเป๋า & stack รวมกันไปทำปุ๋ยได้ทันที) หรือคงไอคอนผักเดิมแล้วแปะ Overlay? *(แนะนำ: ใช้ **Overlay** ตอนครบ 24 ชม. ที่ลดดาว/เริ่มช้ำ และแปลงเป็น **ไอคอนกลาง `spoiled_crop`** ตอนครบ 48 ชม. ที่เน่าแล้วเพื่อรวมกองไปทำปุ๋ยได้ง่าย!)*

**Prompt ด่าน 2 — ไอคอนผักเน่า + Overlay + ต้นเหี่ยวเปลี่ยนฤดู (Shared Icon Sheet):**
```text
Pixel art game asset reference, 32x32 pixel grid, 3/4 top-down view (camera in front of the subject, tilted down about 30–45 degrees: we see its front side and a little of its top; NOT isometric, NOT diamond-shaped tiles, NOT straight overhead), crisp hard-edged pixels, limited palette of about 24–32 colors, {OUTLINE}, flat solid pure magenta (#FF00FF) background, no text, no watermark, centered, front-lit, readable silhouette.
Avoid: 3D render, realism, photo, blur, soft gradients, anti-aliasing, painterly texture, logos, any existing game characters or styles.
Icon sheet on a 32x32 grid: (1) generic spoiled rotten crop bundle (slumped olive-green and muted-purple mushy vegetable lump with tiny green stink curls and two tiny cartoon flies, light-hearted not gross), (2) spoilage warning corner overlay icon (small green stink cloud with a wilted leaf droplet for the top-right corner of a 32x32 slot), (3) withered dried plant, plant only (at most a small dirt mound hugging the base; no ground tile, no square or diamond patch of soil) for season change (pale tan curled dry leaves that still contrast against dark soil). One item per cell, strong silhouette, 1-pixel outline.
```

### 8.2 ป้ายดาวคุณภาพ 1★–5★ (Shared Quality Overlay — อัปเดตตาม #69)

> **อัปเดต 2026-12-14:** ทำแล้วด้วยสคริปต์ `pnpm badges` → `public/game/sprites/ui/quality-stars.png` (ดาวสีตามระดับ + ตัวเลข) · สีแก้ที่ `art/badges.json`

> คุณภาพเปลี่ยนจาก 3 ขั้นเป็น **5 ดาว ×1 / ×1.15 / ×1.3 / ×1.5 / ×2** (มติ 2026-12-10 · [`docs/core/14`](../core/14-time-and-core-decisions.md) ข้อ 1.1) → ใช้ sprite ผักเดิมทุกชนิด + **ไอคอนดาว 1 ชุดใช้ร่วมกัน** ไม่ต้องวาดผักแยกตามดาว

- **1★** = ไม่มีป้าย · **2★–4★** = ป้ายดาวเล็กมุมซ้ายล่าง (`32×32` พื้นโปร่งใส) แสดงจำนวนดาวหรือสีไล่ระดับ (เช่น ทองแดง → เงิน → ทอง) · **5★** = ป้ายเด่นสุด (สีพิเศษ + ประกาย 1–2 พิกเซล) เพราะเป็นของอวดที่ผูกกับฉายา (`E2`) และสถิติเมือง (`F4`)
- วางมุมซ้ายล่าง ไม่ทับตัวเลขจำนวนกอง (มุมขวาล่าง) และไม่ทับ Overlay ใกล้เน่า (มุมขวาบน) · ต้องอ่านออกใต้ Night Tint
- ไอคอนที่ต้องทำ: **4 ชิ้น** (2★, 3★, 4★, 5★) — เปิดเป็น Art Asset Issue เดียว
- ⚠️ ข้อสังเกตจากรีวิว #67: ต้นหอม, กระเทียม, กวางตุ้ง, ไชเท้า โทนขาว + เขียวคล้ายกัน → ตอนตรวจด่าน 3 ให้วางไอคอน 4 ชนิดนี้เรียงกันใต้ Night Tint ถ้าแยกไม่ออกให้สลับตัวเลือกจากตาราง 48 ชนิด

---

## 9. ขั้นตอนถัดไปหลังทีมโหวตใน Issue #49

1. ~~ทีมและเจ้าของงานรีวิว/โหวตตาราง 16 ชนิด + ฤดู Demo (`Spring`) + ตัวเลือกสลับ (เช่น `Thai Chili` แทน `Blueberry` ใน Summer S3 หากต้องการ) ในคอมเมนต์ของ Issue [#49](https://github.com/eakkaphop-242/harvest-syndicate/issues/49)~~ → **เสร็จ 2026-12-11:** เจ้าของอนุมัติตามที่เสนอ (บลูเบอร์รีคงเดิม)
2. ~~เมื่อเจ้าของงาน OK รายชื่อแล้ว เปิด PR แยกนำรายชื่อ 16 ชนิดลง [`docs/core/14-time-and-core-decisions.md`](../core/14-time-and-core-decisions.md) ข้อ 1.1 (`B1`), อัปเดต `README.md`, และอัปเดตสถานะแถวนี้ใน [`docs/proposals/README.md`](README.md) เป็น `✅`~~ → **เสร็จใน PR มติ 2026-12-11** (README ไม่ต้องเพิ่มรายชื่อ — เป็นหน้าภาพรวม)
3. ทีม Art/UX เปิด Issue ด้วยเทมเพลต [**Art Asset**](../../.github/ISSUE_TEMPLATE/art_asset.md) เริ่มจากชุด **Spring (4 ชนิด + ไอคอนผักเน่า)** ก่อน → เจนภาพ ref ด่าน 2 → วาดจริงใน Aseprite → ตรวจ Checklist ด่าน 3–4 ใน [`docs/references/23-gemini-asset-brief-pack.md`](../references/23-gemini-asset-brief-pack.md)
