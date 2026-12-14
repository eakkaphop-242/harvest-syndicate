# NPC Backgrounds & Portrait Prompt Pack

สถานะ: **ร่างสำหรับบรีฟ Art/UX และ issue #139** · ยึดรายชื่อ/ความสัมพันธ์จาก `docs/game-design/25-npc-daily-requests-and-dialogue.md` ข้อ 4; ไม่เปลี่ยน canon โดยไม่จำเป็น

## วิธีอ่าน

- **ฐานจาก lore** คือข้อมูลที่มีอยู่ในเอกสารเกมแล้ว
- **ภูมิหลังเสนอ** คือเรื่องสั้นที่ต่อจากนิสัย/ความสัมพันธ์เดิม เพื่อให้ภาพและบทพูดมีแกนเดียวกัน; ใช้เป็นแนวทาง ไม่เพิ่มเหตุการณ์สำคัญหรือระบบเกม
- ชื่อ 4 คนหลัง MVP ยังเป็นชื่ออาชีพร่างและรอ #177; ใช้ชื่อบทบาทใน prompt ไปก่อน
- ทุกคนใช้ prompt กลางด้านล่าง + prompt เฉพาะตัวของคนนั้น

## Prompt กลาง (Gemini ใช้ทำ concept เท่านั้น)

ใช้ prompt กลางนี้หนึ่งครั้งต่อ NPC แล้วต่อท้ายด้วย **prompt เฟส** หนึ่งชุดและ **prompt เฉพาะตัว** ของคนนั้น:

```text
Create an original concept reference for a **Harvest Syndicate NPC dialogue portrait sprite**: a hand-drawable, 2D hi-bit pixel-art bust (head and shoulders) that will appear beside dialogue in the game's UI. Design it for one square **64x64 pixel portrait canvas**: center the face, keep the full hair silhouette and shoulders inside the crop, leave a small safe margin, and make facial features readable at native 64x64 size. This is a portrait sprite task, NOT a full-body character sheet, scene, background illustration, poster, tileset, or UI mockup. Keep the same apparent age, face, hair, outfit, crop, and coordinated limited palette across requested expressions; only the facial expression may change. Use crisp hard-edged pixel clusters and hi-bit pixel shading with no anti-aliasing. For this concept reference only, use a flat solid magenta (#FF00FF) background; the final game portrait will be drawn on its own transparent canvas. No text, letters, speech bubbles, frame, watermark, logo, extra characters, props covering the face, gradients, blur, photorealism, 3D, or copied/existing game characters or styles. This is a visual reference only, not a final game asset.
```

**Prompt เฟส — เลือกเพียงชุดเดียว:**

- **Demo ตอนนี้:** `Show exactly one portrait with the normal/default expression only. Do not add other emotion panels.`
- **MVP และชุดที่ทำครบ:** `Show exactly four separate bust portraits of the same character in a clean 2x2 grid, in this order: normal/default, happy, sad, angry. Change only the expression between panels.`

คำใน prompt ใช้ `normal/default` ให้ตรงกับ **ปกติ** ในเอกสาร; ไม่ใช้คำแทนว่า `neutral`. Demo จะเพิ่มอารมณ์ที่เหลือก่อนเข้า MVP ตามมติใน #139.

ข้อเสนอสำหรับผู้รีวิว: พิจารณาให้สีผิว/ผม/ชุดและ silhouette แยกจากตัวละครอื่นก่อนเลือก concept; อย่าตัดสินจากการเลียนแบบภาพเกมที่มีอยู่

## Character background + prompt modifiers

### 1. มิ้นท์ — Demo · ร้านเมล็ด
- **ฐานจาก lore:** แม่ของโมจิ, ลูกสาวจูน, ญาติของฟ้า; ใจดี ขี้เม้าท์ รู้เรื่องคนในเมือง; ดูแลร้านเมล็ดและช่วยผู้เล่นเรื่องผลผลิต
- **ภูมิหลังเสนอ:** โตมากับความรู้เรื่องฤดูกาลและการเพาะปลูกจากครอบครัวจูน แล้วสร้างบทบาทของตัวเองในร้านเมล็ดพันธุ์ เธอถามไถ่คนอื่นเพราะอยากให้ชุมชนเชื่อมถึงกัน ไม่ใช่เอาเรื่องคนไปทำร้ายใคร
- **Prompt เฉพาะ:** `Adult woman seed-shop owner, practical green work apron over a warm everyday blouse, a small seedling pin, kind alert eyes and a knowing friendly smile; welcoming, curious, reassuring, never mean or sly-villainous. Keep her visually distinct from the younger child NPC.`

### 2. โมจิ — Demo · เด็กในจัตุรัส
- **ฐานจาก lore:** ลูกสาวมิ้นท์ หลานจูนและฟ้า; ซน ช่างถาม สะสมหิน ชอบดอกไม้; พยายามทำบ้านให้กบและดูแลหมาจรผ่านของที่ทำให้
- **ภูมิหลังเสนอ:** เป็นเด็กที่มองเห็นเรื่องเล็ก ๆ ที่ผู้ใหญ่เดินผ่าน ทั้งหินสวย กบ และหมาจร เธอชอบทำของให้คน/สัตว์รอบตัวและเอาข่าวจากบ้านหนึ่งไปเล่าอีกบ้านหนึ่ง
- **Prompt เฉพาะ:** `A clearly child-aged girl, short childlike proportions in the bust crop, simple comfortable clothes with a handmade flower or pebble charm; bright curious eyes and playful, gentle energy. Age-appropriate fully clothed design; no makeup, no mature styling, no adult proportions.`

### 3. แบงค์ — MVP · ช่างตีเหล็ก
- **ฐานจาก lore:** พี่ชายเต้ย, ลูกพี่ลูกน้องไอซ์, แอบชอบมิ้นท์; ปากแข็ง พูดน้อยแต่ห่วงคน; ช่างตีเหล็กที่ทำเครื่องมือและงานอัปเกรด
- **ภูมิหลังเสนอ:** ใช้ฝีมือช่างเป็นวิธีช่วยคนมากกว่าคำพูด เขาไม่ค่อยอธิบายความรู้สึก แต่จำได้ว่าใครต้องใช้เครื่องมือเมื่อไร และงานชิ้นไหนควรซ่อมก่อน
- **Prompt เฉพาะ:** `Adult man blacksmith, sturdy but not exaggerated body, dark practical work shirt and leather apron, subtle soot mark, focused reserved eyes with a protective softness; simple metal-tool motif, no weapon and no aggressive pose.`

### 4. เต้ย — MVP · ช่างไม้
- **ฐานจาก lore:** น้องชายแบงค์, ลูกพี่ลูกน้องไอซ์, เป็นอาที่โมจิไว้ใจ; ตลก ชอบโม้ผลงาน; ช่างไม้ทำโรงเรือน รั้ว และกล่อง
- **ภูมิหลังเสนอ:** ชอบเล่าให้งานไม้ธรรมดาฟังเหมือนโปรเจกต์ยิ่งใหญ่ แต่ตั้งใจทำชิ้นงานให้ใช้ได้นาน เขาเอาความสนุกมาช่วยให้โมจิกล้าถามและทำให้บ้านช่างไม่เงียบเกินไป
- **Prompt เฉพาะ:** `Adult man carpenter, rolled sleeves, sawdust on a simple work vest, a small pencil behind one ear, expressive amused eyes and a playful confident grin; warm handmade-wood motif, not a blacksmith and no weapon.`

### 5. จูน — MVP · ร้านปศุสัตว์
- **ฐานจาก lore:** แม่มิ้นท์, ยายของโมจิและฟ้า; ดุแต่รักสัตว์ ชอบสอน; ดูแลร้านปศุสัตว์/อุปกรณ์และรู้เรื่องสุขภาพสัตว์
- **ภูมิหลังเสนอ:** ประสบการณ์ดูแลสัตว์ทำให้เธอพูดตรงและไม่ยอมให้ใครละเลยงานพื้นฐาน เธอสอนลูกหลานด้วยการให้ลงมือทำ และแสดงความรักผ่านอาหาร/อุปกรณ์ที่เตรียมไว้
- **Prompt เฉพาะ:** `Older adult woman ranch-supply keeper, silver strands in practical tied-back hair, sturdy farm blouse and apron, firm caring eyes, small egg or animal-care motif; wise and capable, not frail or caricatured.`

### 6. เมย์ — MVP · แผงข้าวแกง
- **ฐานจาก lore:** น้องสาวเลโอ, สนิทกับโมจิ, คู่กุ๊กกิ๊กไอซ์; เร็ว ใจร้อน ทำอาหารอร่อย; ขายอาหารง่าย ๆ ที่แผงกลางจัตุรัส
- **ภูมิหลังเสนอ:** เธอใช้การทำอาหารดูแลเมืองทั้งเมือง แผงเป็นที่ที่คนแวะพักและคุยกัน แม้จะบ่นเวลาออร์เดอร์ช้าแต่ก็ทำเผื่อคนที่ทำงานดึกเสมอ
- **Prompt เฉพาะ:** `Adult woman village food-stall cook, hair tied with a simple cloth band, practical bright apron, energetic eyebrows and confident warm smile; lively, quick-moving personality, subtle cooking/steam motif, not a restaurant chef uniform.`

### 7. เลโอ — MVP · ศาลากลาง
- **ฐานจาก lore:** พี่ชายเมย์, พ่อของหมอในอนาคต, หัวหน้า/ผู้ประสานงานไอซ์และเต้ย; ขี้กังวล อยากให้เมืองดูดี; ดูแลเมืองและงานกลุ่ม
- **ภูมิหลังเสนอ:** เขารับหน้าที่ประสานงานเพราะเชื่อว่าถ้าทุกคนช่วยกัน เมืองจะน่าอยู่ขึ้น ความกังวลทำให้เขาจดรายการและตรวจงานซ้ำ แต่ความตั้งใจจริงทำให้ชาวเมืองไว้ใจ
- **Prompt เฉพาะ:** `Adult man town administrator, neat but slightly rumpled vest and shirt, a folded town notice or simple civic pin, earnest worried eyes with a kind expression; responsible and approachable, not wealthy or authoritarian.`

### 8. ฟ้า — MVP · ร้านสัตว์เลี้ยงและแฟชั่น
- **ฐานจาก lore:** หลานสาวจูนและลูกพี่ลูกน้องมิ้นท์; ติดเทรนด์และชอบแต่งตัว; ขายหมาเฝ้าแปลง/แฟชั่นพื้นฐานใน MVP และดูแลอุปกรณ์สัตว์เลี้ยง
- **ภูมิหลังเสนอ:** โตมากับคนในบ้านที่ดูแลสัตว์ แต่เลือกเติมความสนุกด้วยเสื้อผ้าและสี เธอมองว่าของใช้สัตว์ก็แต่งให้มีบุคลิกได้ และแนะนำสไตล์โดยไม่ทำให้ลูกค้ารู้สึกผิดที่เลือกแบบเรียบ ๆ
- **Prompt เฉพาะ:** `Young adult woman pet-fashion shopkeeper, stylish layered everyday outfit with one bold but tasteful accessory, a fabric or paw-shaped brooch, confident expressive eyes and friendly trend-aware smile; distinct from the tailor and from the older Jun.`

### 9. ไอซ์ — MVP · สถานีตำรวจ
- **ฐานจาก lore:** ลูกพี่ลูกน้องแบงค์/เต้ย, คู่กุ๊กกิ๊กเมย์, ลูกน้องเลโอ; จริงจัง ขี้เกรงใจ ชอบกาแฟ; ทำงานลาดตระเวนและเวรดึก
- **ภูมิหลังเสนอ:** เลือกงานตำรวจเพราะอยากให้คนในเมืองรู้สึกปลอดภัย แต่ยังเรียนรู้ว่าจะเข้าหาคนอย่างไรโดยไม่ทำให้เขาอึดอัด กาแฟกับอาหารที่เมย์ฝากกลายเป็นกำลังใจในเวรดึก
- **Prompt เฉพาะ:** `Adult man village police officer, modest original local uniform without real-world insignia, tidy collar, slightly tired but kind eyes, restrained shy smile, subtle coffee-cup warmth; trustworthy, not intimidating or militarized.`

### 10. หมอ (ชื่อร่าง: หมอกานต์) — หลัง MVP · คลินิก
- **ฐานจาก lore:** ลูกชายเลโอและหลานอาเมย์; ใจเย็น สุภาพ; ดูแลคลินิกและรักษาอาการป่วยทั่วไป
- **ภูมิหลังเสนอ:** เติบโตมากับการเห็นพ่อพยายามดูแลเมืองและน้าทำอาหารให้คน จึงเลือกดูแลสุขภาพในแบบของตัวเอง เขาอธิบายอย่างใจเย็นและช่วยให้คนไม่กังวลเกินเหตุ
- **Prompt เฉพาะ:** `Adult male village doctor, clean practical clinic coat over everyday clothes, small medicine pouch, calm attentive eyes and reassuring expression; subtle family resemblance to Leo without copying his face, no logos or dramatic medical symbols.`

### 11. ช่างตัดเสื้อ (ชื่อร่าง: คุณพลอย) — หลัง MVP · ร้านชุดตามฤดู
- **ฐานจาก lore:** พี่สาว/อาจารย์ของฟ้า; พิถีพิถัน รักผ้า; ทำชุดกันอากาศและแฟชั่นตามฤดู
- **ภูมิหลังเสนอ:** สอนฟ้าให้เห็นว่าผ้าและสีช่วยให้คนรู้สึกมั่นใจได้ พร้อมให้ความสำคัญกับการใช้งานจริง เธอเลือกเนื้อผ้าตามฤดูและไม่มองชุดสวยกับชุดกันอากาศเป็นคนละเรื่อง
- **Prompt เฉพาะ:** `Adult woman seasonal tailor, precise composed expression, elegant but practical clothes, measuring tape draped neatly and a small fabric swatch, warm mentor energy; mature and distinct from the younger fashionable Fah.`

### 12. คนตกปลา (ชื่อร่าง: ลุงสิน) — หลัง MVP · ท่าเรือ
- **ฐานจาก lore:** พ่อของไอซ์, อาของแบงค์และเต้ย; อารมณ์ดี รักทะเล; ขายอุปกรณ์ตกปลาและดูแลการส่งเรือ
- **ภูมิหลังเสนอ:** ใช้เวลาทำงานระหว่างทะเลกับท่าเรือจนรู้จักจังหวะน้ำและคนเดินทาง เขาเล่าเรื่องสนุกเพื่อให้ลูกหลานเห็นว่าทะเลต้องใช้ทั้งความอดทนและความเคารพ
- **Prompt เฉพาะ:** `Adult man fisherman, sun- and sea-weathered but cheerful face, practical coastal shirt and simple knit cap, subtle rope or net detail, warm eyes; understated family resemblance to Ice and the blacksmith brothers, no pirate costume.`

### 13. พ่อค้าเร่ (ชื่อร่าง: พ่อค้าโอม) — หลัง MVP · รถ/เรือพ่อค้า
- **ฐานจาก lore:** เพื่อนเก่าและคู่แข่งค้าขายของมิ้นท์; ปากหวาน ช่างต่อรอง; เดินทางมาขายของแปลกและสินค้านอกฤดูตามตาราง
- **ภูมิหลังเสนอ:** เดินทางแลกเปลี่ยนสินค้าจนรู้ว่าของแบบเดียวกันมีคุณค่าต่างกันในแต่ละชุมชน เขาแข่งกับมิ้นท์เรื่องลูกค้าแต่ยังรักษาความเป็นเพื่อนไว้ เพราะต่างรู้ว่าตลาดเมืองต้องมีทั้งร้านประจำและคนเดินทาง
- **Prompt เฉพาะ:** `Adult male traveling merchant, personable clever smile, practical layered travel clothes with a compact ledger and a few distinct trade tags, lively eyes; charming but trustworthy, no villain styling, no luxury overload.`

## ขั้นตอนส่งงานสำหรับทีม

1. เปิด #139 แล้วคอมเมนต์ `รับ <ชื่อตัวละคร>` เพื่อกันทำซ้ำ; รับได้ครั้งละหนึ่งตัวหรือหลายตัว
2. เปิด [Gemini](https://gemini.google.com), วาง **Prompt กลาง + Prompt เฉพาะตัว**; ชื่อเกม/ศิลปิน/แบรนด์และตัวละครจากสื่ออื่นห้ามอยู่ใน prompt
3. เลือก concept ที่หน้า/ชุด/silhouette อ่านชัดและแยกจากตัวอื่น แล้วแนบภาพในคอมเมนต์ #139 โดยพิมพ์ชื่อ NPC และคำว่า `AI concept — reference only` ก่อนภาพ; Demo ใช้ prompt เฟสปกติภาพเดียว ส่วน MVP ใช้ prompt สี่อารมณ์
4. ขอให้ทีม UX รีวิว concept ก่อน; ถ้ายังสับสนกับบุคลิกหรือซ้ำ NPC อื่น ให้แก้ prompt และแนบ concept รอบใหม่
5. เมื่อ concept ผ่าน ให้วาดใหม่เองบน canvas `64×64 px` ตาม #139, แยกเลเยอร์ `base/eyes/mouth/brows`; Demo วาดปกติก่อนและเติมดีใจ/เศร้า/โกรธให้ครบก่อน MVP ส่วน MVP ทำครบ 4 อารมณ์ (ปกติ/ดีใจ/เศร้า/โกรธ); **ห้าม trace, pixelize, หรือ commit ภาพ AI**
6. ส่ง PR เฉพาะไฟล์งานวาดจริงใน `art/source/characters/portraits/` และไฟล์ export ที่ `public/game/sprites/npc/portraits/`; ทีม UX + ผู้ตรวจอีกหนึ่งคนตรวจในบทสนทนาจริง

**ภาพอ้างอิงเท่านั้น:** ตัวละครและภาพที่ขยับต้องวาดเองบน grid ตาม `docs/references/22` ข้อ 2 และ `docs/05`; issue #139 เป็นงาน portrait ไม่ใช่งานภาพเดิน (#140)
