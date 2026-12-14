import { and, asc, eq, ne, sum } from "drizzle-orm";
import { BALANCE } from "../../../shared/balance-config.js";
import { STORE_IDS, storeAccepts, storeLimit, type StoreId } from "../../../shared/inventory.js";
import { agedHoursAt, freshView } from "../../../shared/spoilage.js";
import { frontTile, levelsReach, standingTile, storeAt, type Facing, type GameMap, type Level } from "../../../shared/tilemap.js";
import { GameError } from "../../core/errors.js";
import { farmPlots, inventoryItems } from "../../db/schema/index.js";
import { withTx } from "../../db/tx.js";
import type { Database } from "../../db/types.js";
import type { Farm } from "../farm/service.js";
import type { Star } from "../farm/rules.js";

/**
 * ฝาก/ถอนของระหว่างกระเป๋ากับที่เก็บ (B4 · #202) — ที่เก็บ = object `type = store` ในแมป server ดูชนิดจากช่องเอง ไม่เชื่อ client
 * - ที่เก็บผูกแปลง (property `plot`) = ของเจ้าของแปลงคนเดียว · ไม่ผูก (ตู้เย็นในบ้าน) = ใครเปิดก็เห็นของตัวเอง
 * - ย้ายแล้วอายุผักเดินต่อจากเดิม ไม่รีเซ็ต (#53) · ฝาก 1 ครั้ง = 1 แถว ไม่รวมกอง (นับความจุเป็นชิ้นอยู่แล้ว ของใหม่จึงไม่เสียตามของเก่า)
 * - Shipping Bin: `moved_at` = ตอนหยอด (นับเวลาค้างก่อนตัดรอบ) · ถอนได้จนถึงตัดรอบ (มติ 2026-12-14)
 * ลำดับล็อก: ฝาก = กระเป๋า → เขียนแถวเดียวกัน · ถอน = แถวที่เก็บ → กระเป๋า (job ตัดรอบ/ยึดล็อกแค่แถวที่เก็บ ไม่จับกระเป๋า จึงไม่วนกัน)
 */
export interface StorageDeps { maps: Map<string, GameMap>; farm: Pick<Farm, "putInBackpack"> }
type Body = { zone: string; x: number; y: number; level?: Level; facing: Facing };
interface At { playerId: number; body: Body; tileX: number; tileY: number }

const fail = (code: ConstructorParameters<typeof GameError>[0]): never => { throw new GameError(code); };

export function createStorage(deps: StorageDeps) {
  /** ที่เก็บที่ช่องนี้ — ต้องเป็นช่องตรงหน้าหรือช่องที่ยืน ชั้นเดียวกัน และเป็นของเรา */
  async function storeOf(db: Database, a: At): Promise<StoreId> {
    const map = deps.maps.get(a.body.zone) ?? fail("inventory.no_store");
    const t = { tx: a.tileX, ty: a.tileY }, me = standingTile(map, a.body);
    const front = frontTile(map, a.body, a.body.facing, BALANCE.actions.rangeTiles);
    if (![me, front].some((x) => x.tx === t.tx && x.ty === t.ty)) fail("farm.out_of_range");
    const s = storeAt(map, t);
    if (!s || !levelsReach(map, { level: a.body.level, tile: me }, { level: s.level, tile: t })) return fail("inventory.no_store");
    if (s.plot != null) {
      const [own] = await db.select({ id: farmPlots.ownerId }).from(farmPlots).where(and(eq(farmPlots.zone, map.id), eq(farmPlots.plot, s.plot)));
      if (own?.id !== a.playerId) fail("farm.no_permission");
    }
    return s.kind;
  }

  return {
    /** กระเป๋าช่อง `slot` → ที่เก็บ `qty` ชิ้น · `itemId` กันกระเป๋าเปลี่ยนไปก่อนคำสั่งมาถึง · ใส่ไม่หมด = ไม่ใส่เลย */
    async deposit(db: Database, a: At & { slot: number; itemId: string; qty: number }, now: number) {
      const kind = await storeOf(db, a);
      await withTx(db, async (tx) => {
        // ล็อกทั้งกระเป๋า → ฝาก 2 คำสั่งพร้อมกันเข้าคิว นับความจุไม่พลาด
        const bag = await tx.select().from(inventoryItems)
          .where(and(eq(inventoryItems.playerId, a.playerId), eq(inventoryItems.container, "backpack"))).orderBy(asc(inventoryItems.slot)).for("update");
        const r = bag.find((x) => x.slot === a.slot && x.itemId === a.itemId && x.qty >= a.qty) ?? fail("farm.no_item");
        if (!storeAccepts(kind, r.itemId, freshView(r, "backpack", now).rotten)) fail("inventory.wrong_store");
        const [{ used }] = (await tx.select({ used: sum(inventoryItems.qty).mapWith(Number) }).from(inventoryItems)
          .where(and(eq(inventoryItems.playerId, a.playerId), eq(inventoryItems.container, kind)))) as [{ used: number | null }];
        if ((used ?? 0) + a.qty > storeLimit(kind)) fail("inventory.store_full");
        const moved = { container: kind, slot: null, qty: a.qty, agedSeconds: agedHoursAt(r, "backpack", now) * 3600, agedAt: new Date(now), movedAt: new Date(now) };
        if (a.qty === r.qty) await tx.update(inventoryItems).set(moved).where(eq(inventoryItems.id, r.id));
        else {
          await tx.update(inventoryItems).set({ qty: r.qty - a.qty }).where(eq(inventoryItems.id, r.id));
          await tx.insert(inventoryItems).values({ ...moved, playerId: a.playerId, itemId: r.itemId, star: r.star, rotten: r.rotten });
        }
      });
      return kind;
    },

    /** ที่เก็บแถว `id` → กระเป๋า `qty` ชิ้น · กระเป๋าใส่ไม่หมด = farm.backpack_full ไม่มีอะไรเปลี่ยน */
    async withdraw(db: Database, a: At & { id: number; qty: number }, now: number) {
      const kind = await storeOf(db, a);
      await withTx(db, async (tx) => {
        const [r] = await tx.select().from(inventoryItems)
          .where(and(eq(inventoryItems.id, a.id), eq(inventoryItems.playerId, a.playerId), eq(inventoryItems.container, kind))).for("update");
        if (!r || r.qty < a.qty) return fail("farm.no_item"); // รวมกรณีเพิ่งถูกตัดรอบขาย/ยึดไป
        const agedHours = agedHoursAt(r, kind, now);
        if (a.qty === r.qty) await tx.delete(inventoryItems).where(eq(inventoryItems.id, r.id));
        else await tx.update(inventoryItems).set({ qty: r.qty - a.qty }).where(eq(inventoryItems.id, r.id));
        await deps.farm.putInBackpack(tx, a.playerId, { itemId: r.itemId, star: r.star as Star | null, rotten: r.rotten, count: a.qty, agedHours }, now);
      });
      return kind;
    },
  };
}
export type Storage = ReturnType<typeof createStorage>;

/** ของในที่เก็บทุกใบของผู้เล่น + ความจุ (`null` = ไม่จำกัด) ณ ตอนนี้ — ดูได้ทุกที่ (มติ docs/core/21 ข้อ 4) */
export async function listStores(db: Database, playerId: number, now: number) {
  const rows = await db.select().from(inventoryItems)
    .where(and(eq(inventoryItems.playerId, playerId), ne(inventoryItems.container, "backpack"))).orderBy(asc(inventoryItems.id));
  return Object.fromEntries(STORE_IDS.map((kind) => {
    const limit = storeLimit(kind);
    const items = rows.filter((r) => r.container === kind).map((r) => {
      const v = freshView(r, kind, now);
      return { id: r.id, itemId: r.itemId, qty: r.qty, star: v.star, freshness: v.stage, agedHours: v.agedHours };
    });
    return [kind, { limit: Number.isFinite(limit) ? limit : null, items }];
  })) as Record<StoreId, { limit: number | null; items: { id: number; itemId: string; qty: number; star: number | null; freshness: string; agedHours: number }[] }>;
}
