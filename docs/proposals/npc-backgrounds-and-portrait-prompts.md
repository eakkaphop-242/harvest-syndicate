# NPC Backgrounds & Portrait Prompt Pack

สถานะ: **ร่างสำหรับบรีฟ Art/UX และ issue #139** · ยึดรายชื่อ/ความสัมพันธ์จาก `docs/game-design/25-npc-daily-requests-and-dialogue.md` ข้อ 4; ไม่เปลี่ยน canon โดยไม่จำเป็น

## วิธีอ่าน

- **ฐานจาก lore** คือข้อมูลที่มีอยู่ในเอกสารเกมแล้ว
- **ภูมิหลังเสนอ** คือเรื่องสั้นที่ต่อจากนิสัย/ความสัมพันธ์เดิม เพื่อให้ภาพและบทพูดมีแกนเดียวกัน; ใช้เป็นแนวทาง ไม่เพิ่มเหตุการณ์สำคัญหรือระบบเกม
- ชื่อ 4 คนหลัง MVP ยังเป็นชื่ออาชีพร่างและรอ #177; ใช้ชื่อบทบาทใน prompt ไปก่อน
- แต่ละตัวละครมี prompt เต็มแบบ standalone ในหัวข้อของตัวเอง; คัดลอกทั้งบล็อกไปใช้ได้ทันที ไม่ต้องเอา prompt หลายส่วนมาต่อกัน

## Prompt ใน issue (Gemini ใช้ทำ concept เท่านั้น)

ทำตามรูปแบบ issue งานภาพเดิม (#90, #163, #197): แต่ละชิ้นมี prompt เต็มแยกของตัวเอง โดยบอกชนิดภาพ ขนาด/องค์ประกอบ style ข้อห้าม และผลลัพธ์ที่ต้องการครบในบล็อกเดียว

- คัดลอก **prompt ทั้งบล็อก** ใต้ชื่อตัวละครนั้นโดยตรง; ไม่ต้องนำหลาย prompt มาประกอบกัน
- Demo ตอนนี้ให้ concept **ปกติ/default 1 ภาพ**; เติมอีก 3 อารมณ์ก่อนเข้า MVP
- MVP และชุดที่ทำครบให้ prompt สร้างภาพ **4 อารมณ์**: ปกติ/default, ดีใจ, เศร้า, โกรธ
- ภาพทุกภาพเป็น concept/reference เท่านั้น; final portrait วาดใหม่บน `64×64 px` ตาม #139

## Character backgrounds + standalone prompts

Prompt แต่ละคนล็อกนิสัยและบทบาท แต่ปล่อยรูปลักษณ์จริงให้ภาพอ้างอิงที่อนุมัติจาก #140 เป็นตัวกำหนด เพื่อให้ sprite เดินกับ portrait เป็นคนเดียวกัน

### 1. มิ้นท์ — Demo · ร้านเมล็ด
- **ฐานจาก lore:** แม่ของโมจิ, ลูกสาวจูน, ญาติของฟ้า; ใจดี ขี้เม้าท์ รู้เรื่องคนในเมือง; ดูแลร้านเมล็ดและช่วยผู้เล่นเรื่องผลผลิต
- **ภูมิหลังเสนอ:** โตมากับความรู้เรื่องฤดูกาลและการเพาะปลูกจากครอบครัวจูน แล้วสร้างบทบาทของตัวเองในร้านเมล็ดพันธุ์ เธอถามไถ่คนอื่นเพราะอยากให้ชุมชนเชื่อมถึงกัน ไม่ใช่เอาเรื่องคนไปทำร้ายใคร
### Prompt — Gemini concept (คัดลอกทั้งบล็อก)

```text
Pixel art game asset reference for an original NPC dialogue portrait in a cozy small-town farming game. Each portrait must fit one square 64x64 pixel canvas and show a centered bust only (head and shoulders), with the full hair silhouette inside the crop, a small safe margin, and a face readable at native size. Hi-bit pixel shading, crisp hard-edged pixel clusters, limited coordinated palette, no anti-aliasing. Flat solid pure magenta (#FF00FF) background, no text, letters, speech bubbles, border, watermark, logo, or extra characters.
Avoid: full-body character sheet, scene or scenery, background illustration, poster, tileset, UI mockup, photorealism, 3D, blur, soft gradients, painterly texture, logos, existing game characters or copied art styles.
Subject: Adult woman seed-shop owner with a warm, observant, welcoming personality; convey her kind curiosity without making her look sly or villainous.
Reference image: Use the attached UX-approved visual identity reference for this exact NPC from #140 (prefer a front-facing idle/walk frame, or the approved character concept if no sprite frame is ready). Match its hair, skin, face shape, outfit, accessories, proportions, and palette. Do not invent or redesign those features. If no approved #140 reference is attached, do not generate the portrait yet; wait for that NPC's reference.
Output: Show exactly one bust portrait with the normal/default expression only. Do not add other emotion panels.
This is a visual concept reference only. Do not present it as a final game sprite; the final transparent portrait will be redrawn by hand on the project grid.
```

### 2. โมจิ — Demo · เด็กในจัตุรัส
- **ฐานจาก lore:** ลูกสาวมิ้นท์ หลานจูนและฟ้า; ซน ช่างถาม สะสมหิน ชอบดอกไม้; พยายามทำบ้านให้กบและดูแลหมาจรผ่านของที่ทำให้
- **ภูมิหลังเสนอ:** เป็นเด็กที่มองเห็นเรื่องเล็ก ๆ ที่ผู้ใหญ่เดินผ่าน ทั้งหินสวย กบ และหมาจร เธอชอบทำของให้คน/สัตว์รอบตัวและเอาข่าวจากบ้านหนึ่งไปเล่าอีกบ้านหนึ่ง
### Prompt — Gemini concept (คัดลอกทั้งบล็อก)

```text
Pixel art game asset reference for an original NPC dialogue portrait in a cozy small-town farming game. Each portrait must fit one square 64x64 pixel canvas and show a centered bust only (head and shoulders), with the full hair silhouette inside the crop, a small safe margin, and a face readable at native size. Hi-bit pixel shading, crisp hard-edged pixel clusters, limited coordinated palette, no anti-aliasing. Flat solid pure magenta (#FF00FF) background, no text, letters, speech bubbles, border, watermark, logo, or extra characters.
Avoid: full-body character sheet, scene or scenery, background illustration, poster, tileset, UI mockup, photorealism, 3D, blur, soft gradients, painterly texture, logos, existing game characters or copied art styles.
Subject: A clearly child-aged girl with curious, playful, gentle energy; age-appropriate fully clothed design, no makeup, no mature styling, and no adult proportions.
Reference image: Use the attached UX-approved visual identity reference for this exact NPC from #140 (prefer a front-facing idle/walk frame, or the approved character concept if no sprite frame is ready). Match its hair, skin, face shape, outfit, accessories, proportions, and palette. Do not invent or redesign those features. If no approved #140 reference is attached, do not generate the portrait yet; wait for that NPC's reference.
Output: Show exactly one bust portrait with the normal/default expression only. Do not add other emotion panels.
This is a visual concept reference only. Do not present it as a final game sprite; the final transparent portrait will be redrawn by hand on the project grid.
```

### 3. แบงค์ — MVP · ช่างตีเหล็ก
- **ฐานจาก lore:** พี่ชายเต้ย, ลูกพี่ลูกน้องไอซ์, แอบชอบมิ้นท์; ปากแข็ง พูดน้อยแต่ห่วงคน; ช่างตีเหล็กที่ทำเครื่องมือและงานอัปเกรด
- **ภูมิหลังเสนอ:** ใช้ฝีมือช่างเป็นวิธีช่วยคนมากกว่าคำพูด เขาไม่ค่อยอธิบายความรู้สึก แต่จำได้ว่าใครต้องใช้เครื่องมือเมื่อไร และงานชิ้นไหนควรซ่อมก่อน
### Prompt — Gemini concept (คัดลอกทั้งบล็อก)

```text
Pixel art game asset reference for an original NPC dialogue portrait in a cozy small-town farming game. Each portrait must fit one square 64x64 pixel canvas and show a centered bust only (head and shoulders), with the full hair silhouette inside the crop, a small safe margin, and a face readable at native size. Hi-bit pixel shading, crisp hard-edged pixel clusters, limited coordinated palette, no anti-aliasing. Flat solid pure magenta (#FF00FF) background, no text, letters, speech bubbles, border, watermark, logo, or extra characters.
Avoid: full-body character sheet, scene or scenery, background illustration, poster, tileset, UI mockup, photorealism, 3D, blur, soft gradients, painterly texture, logos, existing game characters or copied art styles.
Subject: Adult man blacksmith, quiet and reserved but caring; trustworthy rather than aggressive, with no weapon.
Reference image: Use the attached UX-approved visual identity reference for this exact NPC from #140 (prefer a front-facing idle/walk frame, or the approved character concept if no sprite frame is ready). Match its hair, skin, face shape, outfit, accessories, proportions, and palette. Do not invent or redesign those features. If no approved #140 reference is attached, do not generate the portrait yet; wait for that NPC's reference.
Output: Show exactly four separate bust portraits of the same character in a clean 2x2 grid, one portrait per 64x64 cell, in this order: normal/default, happy, sad, angry. Change only the facial expression. Keep face, hair, outfit, apparent age, crop, and colors identical across all four.
This is a visual concept reference only. Do not present it as a final game sprite; the final transparent portrait will be redrawn by hand on the project grid.
```

### 4. เต้ย — MVP · ช่างไม้
- **ฐานจาก lore:** น้องชายแบงค์, ลูกพี่ลูกน้องไอซ์, เป็นอาที่โมจิไว้ใจ; ตลก ชอบโม้ผลงาน; ช่างไม้ทำโรงเรือน รั้ว และกล่อง
- **ภูมิหลังเสนอ:** ชอบเล่าให้งานไม้ธรรมดาฟังเหมือนโปรเจกต์ยิ่งใหญ่ แต่ตั้งใจทำชิ้นงานให้ใช้ได้นาน เขาเอาความสนุกมาช่วยให้โมจิกล้าถามและทำให้บ้านช่างไม่เงียบเกินไป
### Prompt — Gemini concept (คัดลอกทั้งบล็อก)

```text
Pixel art game asset reference for an original NPC dialogue portrait in a cozy small-town farming game. Each portrait must fit one square 64x64 pixel canvas and show a centered bust only (head and shoulders), with the full hair silhouette inside the crop, a small safe margin, and a face readable at native size. Hi-bit pixel shading, crisp hard-edged pixel clusters, limited coordinated palette, no anti-aliasing. Flat solid pure magenta (#FF00FF) background, no text, letters, speech bubbles, border, watermark, logo, or extra characters.
Avoid: full-body character sheet, scene or scenery, background illustration, poster, tileset, UI mockup, photorealism, 3D, blur, soft gradients, painterly texture, logos, existing game characters or copied art styles.
Subject: Adult man carpenter, playful and humorous, a confident storyteller who is kind to children; not aggressive.
Reference image: Use the attached UX-approved visual identity reference for this exact NPC from #140 (prefer a front-facing idle/walk frame, or the approved character concept if no sprite frame is ready). Match its hair, skin, face shape, outfit, accessories, proportions, and palette. Do not invent or redesign those features. If no approved #140 reference is attached, do not generate the portrait yet; wait for that NPC's reference.
Output: Show exactly four separate bust portraits of the same character in a clean 2x2 grid, one portrait per 64x64 cell, in this order: normal/default, happy, sad, angry. Change only the facial expression. Keep face, hair, outfit, apparent age, crop, and colors identical across all four.
This is a visual concept reference only. Do not present it as a final game sprite; the final transparent portrait will be redrawn by hand on the project grid.
```

### 5. จูน — MVP · ร้านปศุสัตว์
- **ฐานจาก lore:** แม่มิ้นท์, ยายของโมจิและฟ้า; ดุแต่รักสัตว์ ชอบสอน; ดูแลร้านปศุสัตว์/อุปกรณ์และรู้เรื่องสุขภาพสัตว์
- **ภูมิหลังเสนอ:** ประสบการณ์ดูแลสัตว์ทำให้เธอพูดตรงและไม่ยอมให้ใครละเลยงานพื้นฐาน เธอสอนลูกหลานด้วยการให้ลงมือทำ และแสดงความรักผ่านอาหาร/อุปกรณ์ที่เตรียมไว้
### Prompt — Gemini concept (คัดลอกทั้งบล็อก)

```text
Pixel art game asset reference for an original NPC dialogue portrait in a cozy small-town farming game. Each portrait must fit one square 64x64 pixel canvas and show a centered bust only (head and shoulders), with the full hair silhouette inside the crop, a small safe margin, and a face readable at native size. Hi-bit pixel shading, crisp hard-edged pixel clusters, limited coordinated palette, no anti-aliasing. Flat solid pure magenta (#FF00FF) background, no text, letters, speech bubbles, border, watermark, logo, or extra characters.
Avoid: full-body character sheet, scene or scenery, background illustration, poster, tileset, UI mockup, photorealism, 3D, blur, soft gradients, painterly texture, logos, existing game characters or copied art styles.
Subject: Older adult woman ranch-supply keeper, firm but affectionate, capable and dignified; not frail or caricatured.
Reference image: Use the attached UX-approved visual identity reference for this exact NPC from #140 (prefer a front-facing idle/walk frame, or the approved character concept if no sprite frame is ready). Match its hair, skin, face shape, outfit, accessories, proportions, and palette. Do not invent or redesign those features. If no approved #140 reference is attached, do not generate the portrait yet; wait for that NPC's reference.
Output: Show exactly four separate bust portraits of the same character in a clean 2x2 grid, one portrait per 64x64 cell, in this order: normal/default, happy, sad, angry. Change only the facial expression. Keep face, hair, outfit, apparent age, crop, and colors identical across all four.
This is a visual concept reference only. Do not present it as a final game sprite; the final transparent portrait will be redrawn by hand on the project grid.
```

### 6. เมย์ — MVP · แผงข้าวแกง
- **ฐานจาก lore:** น้องสาวเลโอ, สนิทกับโมจิ, คู่กุ๊กกิ๊กไอซ์; เร็ว ใจร้อน ทำอาหารอร่อย; ขายอาหารง่าย ๆ ที่แผงกลางจัตุรัส
- **ภูมิหลังเสนอ:** เธอใช้การทำอาหารดูแลเมืองทั้งเมือง แผงเป็นที่ที่คนแวะพักและคุยกัน แม้จะบ่นเวลาออร์เดอร์ช้าแต่ก็ทำเผื่อคนที่ทำงานดึกเสมอ
### Prompt — Gemini concept (คัดลอกทั้งบล็อก)

```text
Pixel art game asset reference for an original NPC dialogue portrait in a cozy small-town farming game. Each portrait must fit one square 64x64 pixel canvas and show a centered bust only (head and shoulders), with the full hair silhouette inside the crop, a small safe margin, and a face readable at native size. Hi-bit pixel shading, crisp hard-edged pixel clusters, limited coordinated palette, no anti-aliasing. Flat solid pure magenta (#FF00FF) background, no text, letters, speech bubbles, border, watermark, logo, or extra characters.
Avoid: full-body character sheet, scene or scenery, background illustration, poster, tileset, UI mockup, photorealism, 3D, blur, soft gradients, painterly texture, logos, existing game characters or copied art styles.
Subject: Adult woman cook, energetic and quick-tempered but caring; confident and lively, not a restaurant-chef stereotype.
Reference image: Use the attached UX-approved visual identity reference for this exact NPC from #140 (prefer a front-facing idle/walk frame, or the approved character concept if no sprite frame is ready). Match its hair, skin, face shape, outfit, accessories, proportions, and palette. Do not invent or redesign those features. If no approved #140 reference is attached, do not generate the portrait yet; wait for that NPC's reference.
Output: Show exactly four separate bust portraits of the same character in a clean 2x2 grid, one portrait per 64x64 cell, in this order: normal/default, happy, sad, angry. Change only the facial expression. Keep face, hair, outfit, apparent age, crop, and colors identical across all four.
This is a visual concept reference only. Do not present it as a final game sprite; the final transparent portrait will be redrawn by hand on the project grid.
```

### 7. เลโอ — MVP · ศาลากลาง
- **ฐานจาก lore:** พี่ชายเมย์, พ่อของหมอในอนาคต, หัวหน้า/ผู้ประสานงานไอซ์และเต้ย; ขี้กังวล อยากให้เมืองดูดี; ดูแลเมืองและงานกลุ่ม
- **ภูมิหลังเสนอ:** เขารับหน้าที่ประสานงานเพราะเชื่อว่าถ้าทุกคนช่วยกัน เมืองจะน่าอยู่ขึ้น ความกังวลทำให้เขาจดรายการและตรวจงานซ้ำ แต่ความตั้งใจจริงทำให้ชาวเมืองไว้ใจ
### Prompt — Gemini concept (คัดลอกทั้งบล็อก)

```text
Pixel art game asset reference for an original NPC dialogue portrait in a cozy small-town farming game. Each portrait must fit one square 64x64 pixel canvas and show a centered bust only (head and shoulders), with the full hair silhouette inside the crop, a small safe margin, and a face readable at native size. Hi-bit pixel shading, crisp hard-edged pixel clusters, limited coordinated palette, no anti-aliasing. Flat solid pure magenta (#FF00FF) background, no text, letters, speech bubbles, border, watermark, logo, or extra characters.
Avoid: full-body character sheet, scene or scenery, background illustration, poster, tileset, UI mockup, photorealism, 3D, blur, soft gradients, painterly texture, logos, existing game characters or copied art styles.
Subject: Adult man town administrator, earnest and slightly anxious but kind; responsible and approachable, not wealthy or authoritarian.
Reference image: Use the attached UX-approved visual identity reference for this exact NPC from #140 (prefer a front-facing idle/walk frame, or the approved character concept if no sprite frame is ready). Match its hair, skin, face shape, outfit, accessories, proportions, and palette. Do not invent or redesign those features. If no approved #140 reference is attached, do not generate the portrait yet; wait for that NPC's reference.
Output: Show exactly four separate bust portraits of the same character in a clean 2x2 grid, one portrait per 64x64 cell, in this order: normal/default, happy, sad, angry. Change only the facial expression. Keep face, hair, outfit, apparent age, crop, and colors identical across all four.
This is a visual concept reference only. Do not present it as a final game sprite; the final transparent portrait will be redrawn by hand on the project grid.
```

### 8. ฟ้า — MVP · ร้านสัตว์เลี้ยงและแฟชั่น
- **ฐานจาก lore:** หลานสาวจูนและลูกพี่ลูกน้องมิ้นท์; ติดเทรนด์และชอบแต่งตัว; ขายหมาเฝ้าแปลง/แฟชั่นพื้นฐานใน MVP และดูแลอุปกรณ์สัตว์เลี้ยง
- **ภูมิหลังเสนอ:** โตมากับคนในบ้านที่ดูแลสัตว์ แต่เลือกเติมความสนุกด้วยเสื้อผ้าและสี เธอมองว่าของใช้สัตว์ก็แต่งให้มีบุคลิกได้ และแนะนำสไตล์โดยไม่ทำให้ลูกค้ารู้สึกผิดที่เลือกแบบเรียบ ๆ
### Prompt — Gemini concept (คัดลอกทั้งบล็อก)

```text
Pixel art game asset reference for an original NPC dialogue portrait in a cozy small-town farming game. Each portrait must fit one square 64x64 pixel canvas and show a centered bust only (head and shoulders), with the full hair silhouette inside the crop, a small safe margin, and a face readable at native size. Hi-bit pixel shading, crisp hard-edged pixel clusters, limited coordinated palette, no anti-aliasing. Flat solid pure magenta (#FF00FF) background, no text, letters, speech bubbles, border, watermark, logo, or extra characters.
Avoid: full-body character sheet, scene or scenery, background illustration, poster, tileset, UI mockup, photorealism, 3D, blur, soft gradients, painterly texture, logos, existing game characters or copied art styles.
Subject: Young adult woman pet-and-fashion shopkeeper, expressive and trend-aware; distinct in personality from older Jun and the tailor, but do not add accessories absent from the reference.
Reference image: Use the attached UX-approved visual identity reference for this exact NPC from #140 (prefer a front-facing idle/walk frame, or the approved character concept if no sprite frame is ready). Match its hair, skin, face shape, outfit, accessories, proportions, and palette. Do not invent or redesign those features. If no approved #140 reference is attached, do not generate the portrait yet; wait for that NPC's reference.
Output: Show exactly four separate bust portraits of the same character in a clean 2x2 grid, one portrait per 64x64 cell, in this order: normal/default, happy, sad, angry. Change only the facial expression. Keep face, hair, outfit, apparent age, crop, and colors identical across all four.
This is a visual concept reference only. Do not present it as a final game sprite; the final transparent portrait will be redrawn by hand on the project grid.
```

### 9. ไอซ์ — MVP · สถานีตำรวจ
- **ฐานจาก lore:** ลูกพี่ลูกน้องแบงค์/เต้ย, คู่กุ๊กกิ๊กเมย์, ลูกน้องเลโอ; จริงจัง ขี้เกรงใจ ชอบกาแฟ; ทำงานลาดตระเวนและเวรดึก
- **ภูมิหลังเสนอ:** เลือกงานตำรวจเพราะอยากให้คนในเมืองรู้สึกปลอดภัย แต่ยังเรียนรู้ว่าจะเข้าหาคนอย่างไรโดยไม่ทำให้เขาอึดอัด กาแฟกับอาหารที่เมย์ฝากกลายเป็นกำลังใจในเวรดึก
### Prompt — Gemini concept (คัดลอกทั้งบล็อก)

```text
Pixel art game asset reference for an original NPC dialogue portrait in a cozy small-town farming game. Each portrait must fit one square 64x64 pixel canvas and show a centered bust only (head and shoulders), with the full hair silhouette inside the crop, a small safe margin, and a face readable at native size. Hi-bit pixel shading, crisp hard-edged pixel clusters, limited coordinated palette, no anti-aliasing. Flat solid pure magenta (#FF00FF) background, no text, letters, speech bubbles, border, watermark, logo, or extra characters.
Avoid: full-body character sheet, scene or scenery, background illustration, poster, tileset, UI mockup, photorealism, 3D, blur, soft gradients, painterly texture, logos, existing game characters or copied art styles.
Subject: Adult man local police officer, serious and shy, trustworthy rather than intimidating or militarized; no real-world insignia.
Reference image: Use the attached UX-approved visual identity reference for this exact NPC from #140 (prefer a front-facing idle/walk frame, or the approved character concept if no sprite frame is ready). Match its hair, skin, face shape, outfit, accessories, proportions, and palette. Do not invent or redesign those features. If no approved #140 reference is attached, do not generate the portrait yet; wait for that NPC's reference.
Output: Show exactly four separate bust portraits of the same character in a clean 2x2 grid, one portrait per 64x64 cell, in this order: normal/default, happy, sad, angry. Change only the facial expression. Keep face, hair, outfit, apparent age, crop, and colors identical across all four.
This is a visual concept reference only. Do not present it as a final game sprite; the final transparent portrait will be redrawn by hand on the project grid.
```

### 10. หมอ (ชื่อร่าง: หมอกานต์) — หลัง MVP · คลินิก
- **ฐานจาก lore:** ลูกชายเลโอและหลานอาเมย์; ใจเย็น สุภาพ; ดูแลคลินิกและรักษาอาการป่วยทั่วไป
- **ภูมิหลังเสนอ:** เติบโตมากับการเห็นพ่อพยายามดูแลเมืองและน้าทำอาหารให้คน จึงเลือกดูแลสุขภาพในแบบของตัวเอง เขาอธิบายอย่างใจเย็นและช่วยให้คนไม่กังวลเกินเหตุ
### Prompt — Gemini concept (คัดลอกทั้งบล็อก)

```text
Pixel art game asset reference for an original NPC dialogue portrait in a cozy small-town farming game. Each portrait must fit one square 64x64 pixel canvas and show a centered bust only (head and shoulders), with the full hair silhouette inside the crop, a small safe margin, and a face readable at native size. Hi-bit pixel shading, crisp hard-edged pixel clusters, limited coordinated palette, no anti-aliasing. Flat solid pure magenta (#FF00FF) background, no text, letters, speech bubbles, border, watermark, logo, or extra characters.
Avoid: full-body character sheet, scene or scenery, background illustration, poster, tileset, UI mockup, photorealism, 3D, blur, soft gradients, painterly texture, logos, existing game characters or copied art styles.
Subject: Adult male village doctor, calm and reassuring, attentive to patients; no logos or dramatic medical symbols.
Reference image: Use the attached UX-approved visual identity reference for this exact NPC from #140 (prefer a front-facing idle/walk frame, or the approved character concept if no sprite frame is ready). Match its hair, skin, face shape, outfit, accessories, proportions, and palette. Do not invent or redesign those features. If no approved #140 reference is attached, do not generate the portrait yet; wait for that NPC's reference.
Output: Show exactly four separate bust portraits of the same character in a clean 2x2 grid, one portrait per 64x64 cell, in this order: normal/default, happy, sad, angry. Change only the facial expression. Keep face, hair, outfit, apparent age, crop, and colors identical across all four.
This is a visual concept reference only. Do not present it as a final game sprite; the final transparent portrait will be redrawn by hand on the project grid.
```

### 11. ช่างตัดเสื้อ (ชื่อร่าง: คุณพลอย) — หลัง MVP · ร้านชุดตามฤดู
- **ฐานจาก lore:** พี่สาว/อาจารย์ของฟ้า; พิถีพิถัน รักผ้า; ทำชุดกันอากาศและแฟชั่นตามฤดู
- **ภูมิหลังเสนอ:** สอนฟ้าให้เห็นว่าผ้าและสีช่วยให้คนรู้สึกมั่นใจได้ พร้อมให้ความสำคัญกับการใช้งานจริง เธอเลือกเนื้อผ้าตามฤดูและไม่มองชุดสวยกับชุดกันอากาศเป็นคนละเรื่อง
### Prompt — Gemini concept (คัดลอกทั้งบล็อก)

```text
Pixel art game asset reference for an original NPC dialogue portrait in a cozy small-town farming game. Each portrait must fit one square 64x64 pixel canvas and show a centered bust only (head and shoulders), with the full hair silhouette inside the crop, a small safe margin, and a face readable at native size. Hi-bit pixel shading, crisp hard-edged pixel clusters, limited coordinated palette, no anti-aliasing. Flat solid pure magenta (#FF00FF) background, no text, letters, speech bubbles, border, watermark, logo, or extra characters.
Avoid: full-body character sheet, scene or scenery, background illustration, poster, tileset, UI mockup, photorealism, 3D, blur, soft gradients, painterly texture, logos, existing game characters or copied art styles.
Subject: Adult woman seasonal tailor, precise and composed, with a warm mentor personality toward Fah; mature without looking like Fah.
Reference image: Use the attached UX-approved visual identity reference for this exact NPC from #140 (prefer a front-facing idle/walk frame, or the approved character concept if no sprite frame is ready). Match its hair, skin, face shape, outfit, accessories, proportions, and palette. Do not invent or redesign those features. If no approved #140 reference is attached, do not generate the portrait yet; wait for that NPC's reference.
Output: Show exactly four separate bust portraits of the same character in a clean 2x2 grid, one portrait per 64x64 cell, in this order: normal/default, happy, sad, angry. Change only the facial expression. Keep face, hair, outfit, apparent age, crop, and colors identical across all four.
This is a visual concept reference only. Do not present it as a final game sprite; the final transparent portrait will be redrawn by hand on the project grid.
```

### 12. คนตกปลา (ชื่อร่าง: ลุงสิน) — หลัง MVP · ท่าเรือ
- **ฐานจาก lore:** พ่อของไอซ์, อาของแบงค์และเต้ย; อารมณ์ดี รักทะเล; ขายอุปกรณ์ตกปลาและดูแลการส่งเรือ
- **ภูมิหลังเสนอ:** ใช้เวลาทำงานระหว่างทะเลกับท่าเรือจนรู้จักจังหวะน้ำและคนเดินทาง เขาเล่าเรื่องสนุกเพื่อให้ลูกหลานเห็นว่าทะเลต้องใช้ทั้งความอดทนและความเคารพ
### Prompt — Gemini concept (คัดลอกทั้งบล็อก)

```text
Pixel art game asset reference for an original NPC dialogue portrait in a cozy small-town farming game. Each portrait must fit one square 64x64 pixel canvas and show a centered bust only (head and shoulders), with the full hair silhouette inside the crop, a small safe margin, and a face readable at native size. Hi-bit pixel shading, crisp hard-edged pixel clusters, limited coordinated palette, no anti-aliasing. Flat solid pure magenta (#FF00FF) background, no text, letters, speech bubbles, border, watermark, logo, or extra characters.
Avoid: full-body character sheet, scene or scenery, background illustration, poster, tileset, UI mockup, photorealism, 3D, blur, soft gradients, painterly texture, logos, existing game characters or copied art styles.
Subject: Adult man fisherman, cheerful and sea-loving, with a relaxed dependable manner; no pirate costume.
Reference image: Use the attached UX-approved visual identity reference for this exact NPC from #140 (prefer a front-facing idle/walk frame, or the approved character concept if no sprite frame is ready). Match its hair, skin, face shape, outfit, accessories, proportions, and palette. Do not invent or redesign those features. If no approved #140 reference is attached, do not generate the portrait yet; wait for that NPC's reference.
Output: Show exactly four separate bust portraits of the same character in a clean 2x2 grid, one portrait per 64x64 cell, in this order: normal/default, happy, sad, angry. Change only the facial expression. Keep face, hair, outfit, apparent age, crop, and colors identical across all four.
This is a visual concept reference only. Do not present it as a final game sprite; the final transparent portrait will be redrawn by hand on the project grid.
```

### 13. พ่อค้าเร่ (ชื่อร่าง: พ่อค้าโอม) — หลัง MVP · รถ/เรือพ่อค้า
- **ฐานจาก lore:** เพื่อนเก่าและคู่แข่งค้าขายของมิ้นท์; ปากหวาน ช่างต่อรอง; เดินทางมาขายของแปลกและสินค้านอกฤดูตามตาราง
- **ภูมิหลังเสนอ:** เดินทางแลกเปลี่ยนสินค้าจนรู้ว่าของแบบเดียวกันมีคุณค่าต่างกันในแต่ละชุมชน เขาแข่งกับมิ้นท์เรื่องลูกค้าแต่ยังรักษาความเป็นเพื่อนไว้ เพราะต่างรู้ว่าตลาดเมืองต้องมีทั้งร้านประจำและคนเดินทาง
### Prompt — Gemini concept (คัดลอกทั้งบล็อก)

```text
Pixel art game asset reference for an original NPC dialogue portrait in a cozy small-town farming game. Each portrait must fit one square 64x64 pixel canvas and show a centered bust only (head and shoulders), with the full hair silhouette inside the crop, a small safe margin, and a face readable at native size. Hi-bit pixel shading, crisp hard-edged pixel clusters, limited coordinated palette, no anti-aliasing. Flat solid pure magenta (#FF00FF) background, no text, letters, speech bubbles, border, watermark, logo, or extra characters.
Avoid: full-body character sheet, scene or scenery, background illustration, poster, tileset, UI mockup, photorealism, 3D, blur, soft gradients, painterly texture, logos, existing game characters or copied art styles.
Subject: Adult male traveling merchant, charming and tactful, a clever negotiator who remains trustworthy; no villain styling or luxury overload.
Reference image: Use the attached UX-approved visual identity reference for this exact NPC from #140 (prefer a front-facing idle/walk frame, or the approved character concept if no sprite frame is ready). Match its hair, skin, face shape, outfit, accessories, proportions, and palette. Do not invent or redesign those features. If no approved #140 reference is attached, do not generate the portrait yet; wait for that NPC's reference.
Output: Show exactly four separate bust portraits of the same character in a clean 2x2 grid, one portrait per 64x64 cell, in this order: normal/default, happy, sad, angry. Change only the facial expression. Keep face, hair, outfit, apparent age, crop, and colors identical across all four.
This is a visual concept reference only. Do not present it as a final game sprite; the final transparent portrait will be redrawn by hand on the project grid.
```

## ขั้นตอนส่งงานสำหรับทีม

1. เปิด #139 แล้วคอมเมนต์ `รับ <ชื่อตัวละคร>` เพื่อกันทำซ้ำ; รับได้ครั้งละหนึ่งตัวหรือหลายตัว
2. เปิด #140 แล้วตรวจว่ามีภาพอ้างอิงที่ UX อนุมัติสำหรับ NPC คนนั้นหรือยัง; ถ้ายังไม่มี ให้หยุดก่อนเจน concept. เมื่อมีแล้ว แนบภาพนั้นใน [Gemini](https://gemini.google.com) และวาง **prompt เต็มของ NPC คนนั้นทั้งบล็อก**; ชื่อเกม/ศิลปิน/แบรนด์และตัวละครจากสื่ออื่นห้ามอยู่ใน prompt
3. เลือก concept ที่หน้า/ชุด/silhouette ตรงกับ #140 และอ่านชัดที่ขนาดจริง แล้วแนบภาพในคอมเมนต์ #139 โดยพิมพ์ชื่อ NPC และคำว่า `AI concept — reference only` ก่อนภาพ; Demo ใช้ prompt เฟสปกติภาพเดียว ส่วน MVP ใช้ prompt สี่อารมณ์
4. ขอให้ทีม UX รีวิว concept ก่อน; ถ้ายังสับสนกับบุคลิกหรือซ้ำ NPC อื่น ให้แก้ prompt และแนบ concept รอบใหม่
5. เมื่อ concept ผ่าน ให้วาดใหม่เองบน canvas `64×64 px` ตาม #139, แยกเลเยอร์ `base/eyes/mouth/brows`; Demo วาดปกติก่อนและเติมดีใจ/เศร้า/โกรธให้ครบก่อน MVP ส่วน MVP ทำครบ 4 อารมณ์ (ปกติ/ดีใจ/เศร้า/โกรธ); **ห้าม trace, pixelize, หรือ commit ภาพ AI**
6. ส่ง PR เฉพาะไฟล์งานวาดจริงใน `art/source/characters/portraits/` และไฟล์ export ที่ `public/game/sprites/npc/portraits/`; ทีม UX + ผู้ตรวจอีกหนึ่งคนตรวจในบทสนทนาจริง

**ภาพอ้างอิงเท่านั้น:** ตัวละครและภาพที่ขยับต้องวาดเองบน grid ตาม `docs/references/22` ข้อ 2 และ `docs/05`; issue #139 เป็นงาน portrait ไม่ใช่งานภาพเดิน (#140)
