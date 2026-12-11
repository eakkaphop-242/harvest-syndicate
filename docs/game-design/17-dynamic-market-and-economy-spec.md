# 17 — Dynamic Market, Bulk Tax, Upkeep & Season Balance Spec (`C1`, `C2`, `C3`, `A2`, `B4`, `H2`, `H5`)

เอกสารนี้บันทึกสเปกและสูตรคณิตศาสตร์ฉบับ **V2 (Audited against Repo & Exploit-Checked)** สำหรับระบบเศรษฐกิจแกนกลางของ *Harvest Syndicate* เพื่อปิดสถานะ `ต้องทำสูตร` ของ **`C1`**, **`C3`**, **`H2`** และล็อกจุดเชื่อมสำคัญใน **`A2`**, **`B4`**, **`C2`**, และ **`H5`** ให้พร้อมนำไปวางเป็นตัวแปรใน `src/shared/balance-config.ts`

> [!IMPORTANT]
> **สรุปการอัปเดตจากร่าง 1.1 → V2 + การตรวจแก้เพิ่มเติมเทียบกับ Repo ปัจจุบัน:**
> 1. **ไม่มี Ghost-Market Drift:** Mean Reversion หยุดที่ `1.00x` เสมอ — ราคา `> 1.00x` (`1.01x–1.50x` ในฤดู / `1.01x–1.80x` นอกฤดู) เกิดจาก **Demand Pool จริงแบบจำกัดโควตา** (`C7`, `F7/A3`, `C2`, และโควตานอกฤดู) เท่านั้น
> 2. **กัน Silo ฟรีตีตลาดฟื้น & ข้ามฤดู:** เวลาฟื้นตัวจาก `0.40x → 0.95x–0.98x` ใช้ **`24–36 ชม.จริง`**, ล็อกความยาว 1 ฤดูขั้นต่ำ **`>= 96–144 วันเกม` (`48–72+ ชม.จริง`, แนะนำ `144 วันเกม = 72 ชม.จริง`)**, และเพิ่ม **Post-Season Transition Buffer เท่ากับ `item.siloFreshHours` (`24–48 ชม.จริง`)** ก่อนเปิดโควตาราคานอกฤดู (`> 1.00x`) เพื่อปิดรูรั่วการเก็บผักวันสุดท้ายของฤดูใน Silo ฟรีมาขาย `1.80x` ในวันแรกของฤดูถัดไป
> 3. **Tech Stack ตรงตาม `docs/12` (`Less is More`):** คำนวณ **Real-Time Slippage** ด้วย **Node.js In-Memory RAM Price Cache + PostgreSQL ACID Transaction (`SELECT ... FOR UPDATE`)** *(ตัด Redis ออกแล้ว)*
> 4. **กัน Alt-Splitting & Alt-Mule (`Q4`) เชิงคณิตศาสตร์:** ใช้ **Continuous Integral Slippage** + **Market-Glut Surcharge** + **`own_produced_credit` Bulk Tax** ทำให้การกระจายขายผ่าน `10–600` ไอดีรองได้เงินเท่าเดิมหรือแย่กว่าขายตัวหลัก

---

## 1. ภาพรวมแกนตัดสินใจที่ล็อกในสเปกนี้ (Summary Table)

| หมวด | ข้อสรุปที่ล็อก (V2 Audited) | เป้าหมายทางสมดุล |
| :--- | :--- | :--- |
| **1.1.1 Price Driver & Tick (`C1`)** | **Hybrid Real-Time Integral Slippage** (In-Memory RAM + Postgres ACID) + **Daily Game-Day Recovery Step** (ทุก `30–45 นาที`) | กัน 10 Alt Dump Sniping, กัน Ghost Drift `> 1.00x`, และให้ Central Market เป็น **Sell-Only Sink** (ซื้อของระหว่างผู้เล่นผ่าน `C2/F1` เท่านั้น) |
| **1.1.2 Recovery Speed (`C1`)** | ขยับฟื้นทีละขั้นทุก 1 วันเกม — ฟื้นจาก `0.40x → 0.95x–0.98x` ใน **`24–36 ชม.จริง`** (`48–72 วันเกม` ที่ 30 นาที/วัน) | ไม่ลงโทษคนนอน/ทำงาน `8 ชม.` (`14`) แต่ยาวพอให้ของใน Silo ฟรีเสี่ยงตก `Stale` จนต้องใช้ห้องเย็น (`C3`), แปรรูป (`B5/I4`), หรือทำอาหารสัตว์ (`H2`) |
| **1.1.3 Population Scaling (`Q4`)** | `TargetSupply` อิง **EMA 18 ชม. (`12–24 ชม.`) ของ Active Economic Players** (ผ่านเกณฑ์ Stamina/กิจกรรม + อายุบัญชี) + `PopFloor` กันเฉพาะขาลง | กัน Sybil ปั่นเพดานประชากร และกัน 1 คนเทขายตอนตี 3 แล้วทำราคาเซิร์ฟพัง |
| **1.1.4 กรอบราคา, ฤดู & Freshness** | - พืช/ปศุสัตว์มีต้นทุน: **`0.35x–1.50x`**<br>- ปลา/Crab Pot/ของป่าต้นทุน 0 (`I1–I3`): **`0.20x–1.50x`**<br>- ของแปรรูป (`B5/I4`): เพดาน **`>= 1.70x–1.85x`** (ผูกสูตร `Raw + Markup`)<br>- นอกฤดู `Fresh`: โควตาจำกัดช่วง **`1.01x–1.80x`** เปิดหลังพ้น **`Post-Season Buffer (24–48 ชม.จริง)`**<br>- `1 ฤดู (A2)`: **`144 วันเกม` (`72 ชม.จริง` @ 30 นาที/วัน; ขั้นต่ำ `>= 96 วันเกม / 48 ชม.จริง`)**<br>- `Stale/ของร้อน`: ไม่นับกดราคา `Fresh`; `Stale` คิด `×0.50` หลัง Floor และไม่เกิน `1.00x × 0.50 = 0.50x` | ปิด Value Inversion (ดิบแพงกว่าแปรรูป), ปิด Zero-Input Gold Printer, ปิด Silo ฟรีข้ามฤดู, และกันเอาผักเน่ามาทุบตลาด `Fresh` |
| **1.1.5 Visibility & Bird (`H5`)** | HUD/หน้าต่างตลาดทุกคนดู **ราคาปัจจุบัน + แนวโน้ม (`↑/→/↓`)**; กระดานเมืองดู **กราฟย้อนหลัง + ความลึก + โควตาคงเหลือ**; **นก (`H5`) / Skill Book (`07`)** ปลดล็อก **Cross-Map Price Alert** | ไม่บังคับเลือกนกเป็น Meta และกันความได้เปรียบจากการเปิด 2 แท็บ/Discord Bot |

---

## 2. รายละเอียดสูตรคำนวณทางคณิตศาสตร์ (`src/shared/balance-config.ts`)

### 2.1 Section `1.1`: Dynamic Price Engine (`C1`)

เพื่อไม่ให้เกิดการซื้อ-ขายปั่นราคาวนลูป (Wash Trading) **Central Market (`C1`) เป็นตลาดรับซื้อจากผู้เล่นทางเดียว (Sell-Only Sink)** — ผู้เล่นที่ต้องการกว้านซื้อผลผลิตไปส่งออก (`C7`) หรือแปรรูป (`B5`) ต้องซื้อจาก **แผงค้า/ป้ายรับซื้อระหว่างผู้เล่น (`C2`, `F1`)**

สำหรับสินค้า `Fresh` แต่ละชนิด $i$ ระบบเก็บตัวแปรสถานะ 2 ค่าใน Node RAM (พร้อม Sync & Lock ลง PostgreSQL):
- **Supply Pressure $S_i \ge 0$:** แรงกดดันจากสินค้าส่วนเกินที่ถูกเทขายเข้าตลาด (`S_i = 0` คือภาวะสมดุล `1.00x`)
- **Active Demand Pool $(Q_{\text{rem}, i},\; Q_{\text{max}, i},\; B^{\text{max}}_i)$:** โควตาความต้องการจริงที่ยังมีผลอยู่ (เช่น เรือ `C7`, อีเวนต์ `F7/A3`, ป้ายเมือง `C2`, หรือโควตานอกฤดู)

#### A. ตัวคูณราคาฝั่ง Supply ($M^{\text{supply}}_i \le 1.00x$)
$$M^{\text{supply}}_i(S_i) = M^{\text{floor}}_i + \big(1.00 - M^{\text{floor}}_i\big) \cdot e^{-\alpha \cdot S_i}$$
โดย $\alpha = 1.0$ (ค่าเริ่มต้นจูนความชันใน `balance-config.ts`) และ $M^{\text{floor}}_i$ แยกตามประเภทต้นทุน:
- **Costed Crops & Livestock (`B1, H2`):** `0.35x`
- **Zero-Input Natural Goods (`I1–I3`: ปลาทั่วไป, Crab Pot, ของป่า):** `0.20x`
- **Processed & Cooked (`B5, I4`):** `0.40x`

#### B. Real-Time Integral Slippage (กัน Alt-Splitting 100%)
เมื่อผู้เล่นขายสินค้า `Fresh` จำนวน $q$ หน่วย ขณะที่ Supply Pressure เริ่มต้นอยู่ที่ $S_0$ (หากไม่ได้ส่งเข้า Demand Pool):
$$\Delta S = \frac{q}{K^{\text{supply}}_i(t)}$$
ราคาเฉลี่ยต่อหน่วยที่ผู้เล่นได้รับคือ **อินทิกรัลแบบปิด (Closed-Form Integral)** ตลอดช่วง $[S_0,\; S_0 + \Delta S]$:
$$\bar{M}_{\text{fill}}(S_0, \Delta S) = M^{\text{floor}}_i + (1.00 - M^{\text{floor}}_i) \cdot e^{-\alpha S_0} \cdot \left(\frac{1 - e^{-\alpha \Delta S}}{\alpha \Delta S}\right)$$
*(หมายเหตุ Implementation: เมื่อ $\alpha \Delta S < 10^{-6}$ ให้ใช้ Taylor Approximation $1 - \frac{\alpha \Delta S}{2} + \frac{(\alpha \Delta S)^2}{6}$ เพื่อป้องกัน Floating-Point 0/0)*
- **คุณสมบัติเชิงคณิตศาสตร์:** $\int_0^{Q} M(s)\,ds = \sum_{k=1}^{10} \int_{(k-1)Q/10}^{kQ/10} M(s)\,ds$ ทำให้การแบ่งขาย `1,000` ชิ้นผ่าน `10` ไอดีรองได้เงินรวม **เท่ากันเป๊ะถึงทศนิยมหลักสุดท้าย** และอัปเดตสถานะเป็น $S_i \leftarrow S_0 + \Delta S$

#### C. Game-Day Mean Reversion Step (ฟื้นตัว `24–36 ชม.จริง`)
ทุก **1 วันในเกม** (`gameDayMinutes = 30–45 นาที`, ค่าเริ่มต้น `30 นาที`) ระบบลด $S_i$ เข้าหา `0` (ราคาฟื้นเข้าหา `1.00x` และหยุดที่ `1.00x` เสมอ):
$$S_i(t + \Delta t_{\text{day}}) = S_i(t) \cdot \exp\!\left(-\lambda_{\text{hr}} \cdot \frac{\text{gameDayMinutes}}{60}\right)$$
โดยตั้งค่าเริ่มต้น **$\lambda_{\text{hr}} = 0.115\text{ / ชม.จริง}$** (ผูกกับเวลาจริงเพื่อให้ไม่ว่าเซิร์ฟเวอร์ตั้ง `30` หรือ `45` นาที/วัน เวลาฟื้นตัวจริงจะคงที่เสมอ):
- เมื่อราคาพังลงไปที่ **`0.40x`** ($S_0 \approx 2.565$ สำหรับพื้น `0.35x`):
  - หลังหลับ **`8 ชม.จริง`**: ฟื้นเป็น **`0.584x`** (ยังไม่คุ้มจะรอแค่คืนเดียวใน Silo ฟรี)
  - ที่ **`24 ชม.จริง`**: ฟื้นเป็น **`0.903x`**
  - ที่ **`30 ชม.จริง`**: ฟื้นเป็น **`0.949x`**
  - ที่ **`36 ชม.จริง`**: ฟื้นเป็น **`0.974x`** (และตัดเป็น `0` เมื่อ $S_i < 0.005$)
- พร้อมกันใน Tick รายวันเกม: ปิดแท่งเทียนราคาใน `economy_daily_candles` และอัปเดต Weather/Event Modifiers

#### D. Real Demand Quota Pools (`1.01x–1.50x` ในฤดู & `1.01x–1.80x` นอกฤดู)
ราคาเหนือ `1.00x` เกิดได้ **เฉพาะเมื่อมี Demand Pool ที่ Server สร้างขึ้นจริง** เท่านั้น:
1. เมื่อเกิดเหตุการณ์ Demand ใหม่ที่มีปริมาณรับซื้อ $Q_{\text{order}}$ และโบนัสสูงสุด $B^{\text{max}}$:
   - หากสินค้ายังล้นตลาดอยู่ ($S_i > 0$) ปริมาณ $Q_{\text{order}}$ จะ **ดูดซับ $S_i$ ก่อน** ($\Delta S_{\text{absorb}} = \min(S_i,\; Q_{\text{order}} / K^{\text{supply}}_i)$) เพื่อสะท้อนความจริงว่าตลาดต้องเคลียร์ของล้นก่อนราคาจะพุ่ง
   - โควตาที่เหลือจากการเคลียร์ของล้น $Q_{\text{max}}$ จะเปิดเป็น Demand Pool ให้ขายได้ราคา $1.00 + B^{\text{max}} \cdot (u / Q_{\text{max}})^\gamma$ (ค่าเริ่มต้น $\gamma = 1.0$)
2. **Integral Fill เมื่อขายเข้า Demand Pool:**
   เมื่อขาย $q_{\text{fill}} = \min(q,\; Q_{\text{rem}})$ ออกจาก $Q_{\text{rem}}$ (ให้ $q_{\text{end}} = Q_{\text{rem}} - q_{\text{fill}}$):
   $$\bar{M}_{\text{demand}} = 1.00 + \frac{B^{\text{max}} \cdot \big(Q_{\text{rem}}^{\gamma+1} - Q_{\text{end}}^{\gamma+1}\big)}{(\gamma + 1) \cdot Q_{\text{max}}^\gamma \cdot q_{\text{fill}}}$$
   - ทันทีที่ผู้เล่นขายจนครบโควตา ($Q_{\text{rem}} = 0$) ราคาจะกลับสู่ **`1.00x`** ทันที (และสินค้าส่วนที่เกิน $q - q_{\text{fill}}$ จะไหลลงไปเพิ่ม $S_i$ ตามสูตร B)
   - เมื่อหมดเวลาอีเวนต์/เรือออกจากท่า (`C7`) ระบบล้าง $Q_{\text{rem}} \leftarrow 0$ ทันที (ไม่มีราคาค้างบนฟ้า)
3. **ตารางเพดานโบนัสตามแหล่ง Demand:**
   - **Town Order Board (`C2`):** $B^{\text{max}} \in [0.15, 0.35]$ (`1.15x–1.35x`), โควตาอิง $N_{\text{ema}}$
   - **Port Export (`C7`) & Seasonal Calamity / Event (`A3, F7`):** $B^{\text{max}} \in [0.35, 0.50]$ (`1.35x–1.50x` สำหรับวัตถุดิบดิบ / สูงถึง `1.75x–1.85x` สำหรับสินค้าแปรรูป)
   - **Off-Season Fresh Scarcity (`A2` + `C3`):** $B^{\text{max}} \in [0.50, 0.80]$ (`1.50x–1.80x`), **เปิดเฉพาะหลังพ้น `Post-Season Buffer >= item.siloFreshHours` (`24–48 ชม.จริง`)** และจำกัดโควตา $Q_{\text{off}} = c_{\text{off}} \cdot N_{\text{ema}}$

#### E. Anti-Value-Inversion (`B5, I4`) & Freshness Separation (`B4, D6`)
1. **Processed Pricing Rule (`B5, I4`):**
   - ราคาพื้นฐานของสินค้าแปรรูป $p$ ต้องมากกว่าต้นทุนวัตถุดิบรวมบวกค่าแรง/ค่าไฟ/Upkeep:
     $$P^{\text{base}}_p \ge \left(\sum_k n_k P^{\text{base}}_{r_k}\right) \cdot (1 + m_{\text{proc}}), \quad m_{\text{proc}} \in [0.25,\; 0.50]$$
     *(เช่น อบแห้ง/รมควัน `I4` และอาหารสัตว์ `H2` ใช้ $m_{\text{proc}} \approx 0.25\text{--}0.30$; ชีส/ไวน์/อาหารซับซ้อน `B5` ใช้ $m_{\text{proc}} \approx 0.40\text{--}0.50$)*
   - เพดาน Demand ของสินค้าแปรรูปต้อง **ไม่ต่ำกว่าวัตถุดิบดิบ**:
     $$M^{\text{ceil}}_p(t) = \min\!\left(2.00,\; \max\!\left(1.75,\; \frac{\sum_k n_k P^{\text{live}}_{r_k}(t) \cdot (1 + m_{\text{proc}})}{P^{\text{base}}_p}\right)\right)$$
2. **Stale / Spoiled / Stolen Isolation:**
   - **ห้าม** นำยอดขาย `Near-Expiry / Stale`, `Spoiled`, หรือของร้อน `Stolen` (`D6`) ไปเพิ่ม $S_i$ ของสินค้า `Fresh` และ **ห้าม** ใช้เติมโควตา Demand ของ `Fresh` *(และแม้ของร้อน `D6` จะฟอกสถานะครบ `60 นาทีจริง` ตาม `09` แล้ว ก็ยังมี `own_produced_credit = 0` ทำให้โดน Reseller Bulk Tax `+25%` หากนำมาเทขายในตลาดกลาง)*
   - ราคาขายของ `Stale` (รับซื้อเฉพาะตลาดทั่วไปแบบจำกัดหรือไม่รับใน `C7` ส่งออก) คูณ Freshness Penalty **หลัง** Floor และ **ไม่รับโบนัสขาดแคลน `> 1.00x`**:
     $$P_{\text{stale}} = P^{\text{base}}_i \cdot \min\big(M^{\text{supply}}_i(S_i),\; 1.00\big) \cdot \mu_{\text{stale}}, \quad \mu_{\text{stale}} = 0.50$$
     *(ตัวอย่าง: ถ้าตลาดตกอยู่ที่ `0.35x`, ของ `Stale` ได้ `0.35 × 0.50 = 0.175x`; ถ้านอกฤดู `Fresh` อยู่ที่ `1.80x`, ของ `Stale` จาก Silo ฟรีได้สูงสุดแค่ `1.00 × 0.50 = 0.50x`)*
   - **`Spoiled`:** ขายตลาดกลางได้ `0` (นำไปทำปุ๋ยหมัก/ทิ้งเคลียร์ Silo เท่านั้น)

---

### 2.2 Section `1.2`: Progressive Bulk Tax (`C1`) & Anti-Alt-Mule (`Q4`)

เพื่อกันทั้ง **"เจ้าใหญ่เทขายผูกขาด"** และ **"กระจายของให้ 10–100 ไอดีรองขายหลบภาษี"** (Alt-Mule Splitting) ทุกการขายในตลาดกลางคำนวณภาษีรวมเป็น 3 ชั้น:

$$\tau_{\text{total}} = \tau_{\text{base}} + \tau_{\text{glut}}(\bar{M}) + \tau_{\text{personal}}(V_{\text{24h}, p, i},\; C^{\text{prod}}_{p, i})$$

1. **Base Market Fee ($\tau_{\text{base}}$):** `3%` สำหรับขายที่ตลาดเมือง (`C1`) *(และ `10%` Convenience Fee สำหรับ Shipping Bin `B4`)*
2. **Market-Glut Surcharge ($\tau_{\text{glut}}$ — 100% Split-Invariant):**
   คิดตามตัวคูณราคาเซิร์ฟเวอร์ $\bar{M}$ ณ ธุรกรรมนั้น (ยกเว้นเมื่อส่งเติม `C7` Port Export หรือ `C2` Town Order):
   - $\bar{M} \ge 0.85$: `+0%`
   - $0.65 \le \bar{M} < 0.85$: `+5%`
   - $0.45 \le \bar{M} < 0.65$: `+12%`
   - $\bar{M} < 0.45$: `+20%`
3. **Personal Bulk Bracket ผูกกับ `own_produced_credit` ($C^{\text{prod}}_{p,i}$):**
   - ทุกครั้งที่ผู้เล่น $p$ **เก็บเกี่ยว / ตกปลา / เก็บของป่า / เก็บผลผลิตสัตว์ / แปรรูป** ด้วยตัวเอง (ตรวจฝั่ง Server) ระบบเพิ่ม `own_produced_credit` ของไอเทมนั้นให้ตามจำนวนจริง (สะสมสูงสุดไม่เกิน `7 × smallholder_cap` เพื่อให้เก็บในห้องเย็น `C3` ข้ามวัน/ข้ามฤดูได้โดยไม่เสียสิทธิ์, และ **ไม่โอนข้ามผู้เล่น** เมื่อเทรด/โยนของให้คนอื่น)
   - กำหนด Allowance ราย `24 ชม.จริง` จากเครดิตผลิตเอง:
     $$A_{p,i} = \min\!\big(C^{\text{prod}}_{p,i},\; Q^{\text{smallholder}}_i\big)$$
     - หาก $A_{p,i} = 0$ *(ไอดีม้า/Alt ที่รับของคนอื่นมาเทขายโดยไม่ได้ผลิตเอง)* → **คิดอัตรา Reseller/Mule Tax `+25%` ทันทีตั้งแต่ชิ้นแรก!** (รวมกับ `Base 3% + Glut` เป็น `28%–48%` แย่กว่าตัวหลักขายเองทุกกรณี)
     - หาก $A_{p,i} > 0$ → อินทิเกรตภาษีขั้นบันไดแบบต่อเนื่องบนยอดขายสะสมรอบ 24 ชม. ($V_{\text{24h}}$):
       - `0 – 1.0 × A`: **`+0%`** *(เกษตรกรรายย่อยที่ขายผลผลิตตัวเองเสียแค่ `3%`)*
       - `1.0 – 2.0 × A`: **`+8%`**
       - `2.0 – 3.5 × A`: **`+16%`**
       - `> 3.5 × A`: **`+25%`**
   - **ข้อยกเว้นสำหรับระบบ Endgame (`C7` Port Export & `C2` Town Orders):** เมื่อนำสินค้ามาส่งเติมออเดอร์เรือ/เมืองที่มีโควตาจริง ระบบ **ยกเว้นทั้ง $\tau_{\text{glut}}$ และ $\tau_{\text{personal}}$ (เสียเฉพาะ $\tau_{\text{base}} = 3\%$)** เพื่อให้พ่อค้ารายใหญ่กว้านซื้อวัตถุดิบจากรายย่อย (`F1/C2`) ไปส่งออกได้จริง

---

### 2.3 Section `1.3`: Population Scaling (`TargetSupply` EMA) & Price Floor (`C2`)

1. **นิยาม Active Economic Player ($N_{\text{active}}$):**
   บัญชีที่นับเป็น `1.0` ในชั่วโมงนั้นต้องผ่าน **ทั้ง 2 เงื่อนไข** เพื่อกัน Sybil Bot/Plot เปล่า:
   - **Account Verification:** อายุบัญชี $\ge 6\text{ ชม.จริง}$ และผ่านการทำกิจกรรมพื้นฐานแรกเริ่มแล้ว
   - **Economic Activity (ใน 24 ชม.ล่าสุด):** ใช้ Stamina กับกิจกรรมผลิตจริง $\ge 50\text{ หน่วย}$ (ปลูก/รดน้ำ/เก็บเกี่ยว/ตกปลา/ขุดเหมือง/แปรรูป) **หรือ** ส่งสินค้า/ทำสัญญาจ้างที่ไม่ใช่คู่สัญญาเครือข่ายเดียวกันสำเร็จอย่างน้อย `1` รายการ
2. **EMA Smoothing + Downside-Only `PopFloor`:**
   $$N_{\text{ema}}(h) = \beta \cdot N_{\text{active}}(h) + (1 - \beta) \cdot N_{\text{ema}}(h - 1), \quad \beta = \frac{2}{18 + 1} \approx 0.105$$
   - สำหรับ **Supply Slippage ($K^{\text{supply}}_i$):** ใช้ `N_eff_supply = max(N_ema, PopFloor)` (ค่าเริ่มต้น `PopFloor = max(15, 0.25 * Peak7DayActive)`) → ป้องกันเซิร์ฟคนน้อยตอนตี 3 ไม่ให้คนขาย 1 คนทุบราคาพัง แต่ **ไม่** ดันราคาขึ้น
   - สำหรับ **NPC Demand Quota ($Q_{\text{order}}$):** ใช้ `N_ema` **ตรงๆ (ไม่ใช้ `PopFloor`)** → กันคนกลุ่มน้อยช่วงคนโล่งมาปั่นโควตาเรือ/ป้ายเมืองที่ใหญ่เกินตัว
3. **กลไก Price Floor สำหรับสายแรงงาน & ผู้เล่นใหม่ (`C2`, `C5`, `I1–I3`):**
   - สินค้าธรรมชาติต้นทุน 0 (`I1–I3`) มี Floor ตลาดกลางต่ำที่ **`0.20x`** เพื่อฆ่าบอท Crab Pot / Green Rain
   - ผู้เล่นใหม่และผู้เล่นล้มละลาย (`C5`) พึ่งพารายได้ขั้นต่ำจาก **Town Order Board (`C2`)** ที่ให้ราคา **`0.65x–0.85x`** แบบ **จำกัดโควตาต่อวันจริงต่อบัญชีที่มีกิจกรรมจริง** (เช่น `8–15` ชิ้น/วัน) — พอสำหรับตั้งตัว แต่บอทหรือสายปั๊มจำนวนมากจะล้นโควตาและโดน Floor `0.20x` กดไว้

---

### 2.4 Section `1.4`: Season Length (`A2`), Cold Storage (`C3`), Shipping Bin (`B4`) & Animal Feed (`H2`)

#### A. Season Length & Anti-Carryover Window (`A2`)
- **ความยาว 1 ฤดู (`A2`):** **`144 วันเกม`** ที่ค่าเริ่มต้น `30 นาที/วันเกม` = **`72 ชม.จริง` (`3 วันจริง`)** *(ช่วงปรับจูน `96–144 วันเกม` = `48–72+ ชม.จริง` — ห้ามต่ำกว่า `48 ชม.จริง`)*
- **1 ปีในเกม (4 ฤดู):** `576 วันเกม` = **`12 วันจริง`** (สอดคล้องกับวิกฤตประจำปี `A3` และ Soft Reset `1–3 เดือนจริง` ใน `Q8`)
- **Post-Season Transition Buffer:** เมื่อขึ้นฤดูใหม่ ช่วง `T_buffer = item.siloFreshHours` (`24–48 ชม.จริง`) แรกของฤดูใหม่ **จะยังไม่เปิด Off-Season Scarcity Quota (`> 1.00x`)** สำหรับผลผลิตของฤดูที่เพิ่งจบ ทำให้ของใน Silo ฟรีที่เก็บตอนท้ายฤดูหมดอายุ `Fresh` ก่อนเปิดโควตา `1.01x–1.80x` เสมอ (มีเพียง **Cold Storage `C3`** เท่านั้นที่อยู่รอดถึงช่วงนอกฤดู)

#### B. Cold Storage & Progressive Land/Building Upkeep (`C3`)
1. **Cold Storage (`C3` + `B4`):**
   - ขยายอายุ `Fresh` เป็น **`2.5x–3.0x`** ของ Silo ธรรมดา (เช่น `24h → 60–72h`, `36h → 90–108h`, `48h → 120–144h` — ยังคงเน่าเสียได้ ไม่เป็นอมตะตาม Guardrail #1)
   - **ค่าบำรุงรักษา (`Upkeep_24h`):** คิดทุก `24 ชม.จริง` (`14-time-and-core-decisions.md`) ที่อัตรา **`8%` ของมูลค่าฐานอ้างอิงต่อ Slot ที่ใช้งานจริง/ความจุที่เปิดใช้ต่อรอบ 24 ชม.** (ปรับจูน `6%–10%`):
     - *ทดสอบรอตลาดฟื้น `30 ชม.` (`0.40x → 0.949x`):* เสีย Upkeep `10.0%` → **กำไรสุทธิ `0.849x`** (ชนะขายตื่นตระหนก `0.40x` และชนะ Silo ฟรีตก `Stale <= 0.50x`)
     - *ทดสอบรอนอกฤดู `60 ชม.` (`1.00x → 1.60x`):* เสีย Upkeep `20.0%` → **กำไรสุทธิ `1.400x`**
     - *ทดสอบดองเล่นๆ ตอนราคา `1.00x` นาน `48 ชม.`:* เสีย Upkeep `16.0%` → **ขาดทุนสุทธิ `0.840x`** (บีบให้คนไม่กักตุนของพร่ำเพรื่อ)
2. **Progressive Land & Building Upkeep Formula (`C3` — เชื่อม `B6` & `H1`):**
   $$\text{Upkeep}_{\text{24h}}(p) = \sum_{L \in \text{Plots}(p)} \Big(\text{BaseLand}_L \cdot (1 + \kappa \cdot \max(0, n_{\text{plots}} - 1))\Big) + \sum_{B \in \text{Buildings}(p)} \text{BaseBldg}_B$$
   - **Starter Plot (`1` แปลงแรก):** $\text{BaseLand}$ ต่ำมากและตัวคูณ $\kappa = 0$ เพื่อไม่ให้ผู้เล่นใหม่ตายตั้งแต่ต้นเกม
   - **Prime Plots (`B6`) / การถือหลายแปลง (`n_plots > 1`):** $\text{BaseLand}$ สูงขึ้นตามทำเล + ค่าปรับทวีคูณ $\kappa \approx 0.15\text{--}0.25$ ต่อแปลงเสริม เพื่อให้คนรวยมีค่าใช้จ่ายคงที่สูงขึ้นเรื่อยๆ และต้องใช้ **ห้องเย็น/โรงเรือน/ทำเลทอง** อย่างคุ้มค่าที่สุด

#### C. Shipping Bin Staggered Cutoff (`B4`)
ปรับจูนจากเดิมใน `docs/15` ที่ตัดรอบพร้อมกันทุก 24 ชม. เพื่อปิดปัญหา **Daily Market Crash** และ **ของเน่าคา Bin**:
- **Cutoff ทุก `6 ชม.จริง` พร้อมกันทั้งเซิร์ฟ (04/10/16/22 เวลาไทย):** *(แทน Staggered ตาม Hash `player_id` เดิม — มติสถาปัตยกรรม `docs/tech/19` ข้อ 0.3 + เวลาตัดรอบ 2026-12-11)* ของทุกคนใน Tick เดียวกันแชร์ Average Integral Slippage จึงยังกัน Daily Crash ได้
- **Raid Exposure Window (`D1`):** ไอเทมที่โยนเข้า Shipping Bin ต้องค้างอย่างน้อย **`1 วันเกม` (`30–45 นาทีจริง`)** จึงจะเข้าสู่รอบตัดถัดไปได้ (กันโยนปุ๊บตัดปั๊บหนีโจร) และระหว่างค้างยังนับอายุความสดต่อเนื่อง
- **Convenience Fee & Batch Pro-Rata:** หักค่าสะดวก **`10%`** (vs `3%` เมื่อเดินไปขายที่ตลาดเมืองเอง) และทุกไอเทมที่ตัดรอบใน Tick เดียวกันแชร์ **Average Integral Slippage** เท่ากัน

#### D. Animal Feed & Livestock Yield (`H2`)
- **สูตรอาหารสัตว์ (`H2`):** `1 Animal Feed` คราฟต์ได้จาก `1 หน่วย` พืชอาหารสัตว์ `Fresh` (ข้าวโพด/ข้าวสาลี/แครอท) **หรือ** `1.35 หน่วย` ของพืช **`Near-Expiry / Stale`** *(ให้ของใกล้เสียจาก Silo มีทางระบายที่มีมูลค่าแทนที่จะขายตลาดได้ `0.175x–0.50x`)*
- **เปรียบเทียบราคา NPC Feed:** ร้านค้า (`C6`) ขาย NPC Feed ที่ราคาคงที่ **`1.15 × P_base_feed_crop`** (เป็นเพดานกันอาหารสัตว์ขาดตลาด แต่แพงกว่าทำเองตอนพืชราคาปกติ)
- **สมดุลรอบผลิตปศุสัตว์ (`12–24 ชม.จริง` ตาม `docs/14:43`):**
  - ที่ตลาด `1.00x`: รายได้จากไข่/นม/ขน/ทรัฟเฟิล = **`1.40x–1.55x`** ของ *(ต้นทุนอาหารสัตว์ทำเอง + Coop/Barn Upkeep `C3`)*
  - เมื่อราคาพืชตก `0.35x–0.65x`: ต้นทุนอาหารสัตว์ลดลง **`35%–65%`** ทำให้สายปศุสัตว์กลายเป็นฟองน้ำดูดผลผลิตล้นตลาด — แต่ถ้ารุมเลี้ยงสัตว์จนไข่/นมล้นตลาด ราคาไข่/นมก็จะไหลลงสู่ `0.35x` ตามสูตร `1.1` เองโดยอัตโนมัติ

---

## 3. สรุปการตรวจสมดุล & ผลกระทบข้ามระบบ (`balance-and-exploit-check` & `domain-lock-impact`)

### 3.1 ผลการตรวจช่องโหว่ 5 ข้อ (`balance-and-exploit-check`)
1. **Alt-Account & Collusion (`Q4`):** ปิดทั้ง Alt-Splitting (Integral Slippage 0% edge), Alt-Mule Dumping (`own_produced_credit = 0` โดน `28%–48%` ทันที), Sybil `TargetSupply` (ต้อง Active Stamina + Age + EMA), และ Wash Trading (Central Market เป็น Sell-Only Sink)
2. **Wealth Hoarding vs Upkeep (`C3`):** Silo ฟรีเก็บข้ามฤดู `1.80x` ไม่ได้ (ติด `Post-Season Buffer`), ห้องเย็นเสีย `8%/24h` ทำให้ดองฟรีขาดทุน (`0.84x` ใน 48 ชม.), และการถือหลายแปลงโดน Progressive Upkeep ($\kappa$)
3. **Newcomer & Bankruptcy (`C5, Q3`):** รายย่อยขายผลผลิตตัวเองเสียภาษีแค่ `3%`, ได้โควตา `C2` (`0.65x–0.85x`) ประทังชีวิตแม้ตลาดบอทปลา/ของป่าจะพังเหลือ `0.20x`
4. **Cozy vs Griefing (`D1, B4`):** ตลาดฟื้นใน `24–36 ชม.` และ Shipping Bin ตัดรอบทุก `6 ชม.` ทำให้คนทำงาน/หลับ `8 ชม.` ไม่โดนลงโทษจนเลิกเล่น ขณะที่ยังรักษา Trade-off ของ Shipping Bin Raid (`1 วันเกม` minimum dwell)
5. **Authoritative Server (`G1`):** ทุกสูตรอยู่ใน `src/shared/` และคำนวณตัดสินใน Node RAM + PostgreSQL `SELECT ... FOR UPDATE` พร้อมบันทึกลง `economy_ledger` & `telemetry_events` (`docs/12`)

### 3.2 ผลกระทบข้าม Domain (`domain-lock-impact`)
- **กระทบและต้องอัปเดตให้ตรงกันใน Repo:**
  - `A2` (`docs/14`): ล็อกความยาวฤดู `144 วันเกม` (`72 ชม.จริง`, ขั้นต่ำ `>= 48 ชม.`) + `Post-Season Buffer`
  - `B4` (`docs/15`): ปรับรอบ Shipping Bin จาก `24 ชม.` พร้อมกันทั้งเซิร์ฟ → `Staggered 6 ชม.` (min dwell `1 วันเกม`) + ห้องเย็นขยายอายุ `2.5x–3.0x`
  - `C1, C2, C3` (`docs/03`): เชื่อมสูตร Slippage, Bulk Tax, Demand Pools, Upkeep และ `C1` Sell-Only Market
  - `H2, H5` (`docs/06`): เชื่อมสูตร Animal Feed Sink (`Stale` 1.35:1) และบทบาทนกคู่ใจ (`H5`) เป็น Cross-Map Price Alert (เปิดราคา+แนวโน้มให้ทุกคนดูได้)
  - `00-feature-map.md`, `01-open-questions.md`, `README.md`, `domain-blueprints.md`: ซิงก์สถานะ **`C1`, `C3`, `H2`** เป็น `ชัดระดับแนวคิด` พร้อมสเปกสูตรครบ
