import { and, asc, eq, gt, lte } from "drizzle-orm";
import { BALANCE } from "../../../shared/balance-config.js";
import { frontTile, levelsReach, standingTile, type Facing, type GameMap, type Level, type TileXY } from "../../../shared/tilemap.js";
import { GameError } from "../../core/errors.js";
import { groundItems } from "../../db/schema/index.js";
import { withTx } from "../../db/tx.js";
import type { Database, Tx } from "../../db/types.js";
import type { Farm } from "../farm/service.js";
import type { Star } from "../farm/rules.js";

/**
 * ของบนพื้น (#83 ส่วน 2 · B4) — วางของ (ของหล่นจากโจร) / เก็บของเข้ากระเป๋า
 * ลำดับล็อก: แถว ground_items → กระเป๋าคนเก็บ (ต่อจาก ช่องดิน → players → กระเป๋า ของ crime/farm)
 */
export type GroundRow = typeof groundItems.$inferSelect;

export interface GroundListener {
  added(row: GroundRow): void;
  removed(id: number): void;
}

export interface GroundDeps {
  maps: Map<string, GameMap>;
  farm: Pick<Farm, "putInBackpack">;
  listener: GroundListener;
}

const fail = (code: ConstructorParameters<typeof GameError>[0]): never => { throw new GameError(code); };
const same = (a: TileXY, b: TileXY) => a.tx === b.tx && a.ty === b.ty;

/** ของที่หล่นก่อนเวลานี้ถือว่าหายแล้ว (`groundDespawnSeconds`) */
const expiredAt = (now: number) => new Date(now - BALANCE.theft.groundDespawnSeconds * 1000);

export function createGround(deps: GroundDeps) {
  /** วางของลงพื้น (อยู่ใน Tx ของคนเรียก) — แจ้งห้องหลัง Tx สำเร็จด้วย `announce` */
  async function dropTx(tx: Tx, v: Omit<typeof groundItems.$inferInsert, "id">): Promise<GroundRow> {
    const [row] = await tx.insert(groundItems).values(v).returning();
    return row!;
  }

  /**
   * เก็บของ 1 กองที่ช่องตรงหน้า หรือช่องที่ยืน (กองเก่าสุดก่อน)
   * ล็อก ground_items ก่อนกระเป๋า (สวนลำดับหลัก) ได้เพราะไม่มีใครล็อกแถว ground_items ที่มีอยู่หลังจับกระเป๋า — ฝั่งหล่นของแค่ INSERT แถวใหม่
   */
  async function pickup(db: Database, a: { playerId: number; body: { zone: string; x: number; y: number; level?: Level; facing: Facing }; tileX: number; tileY: number }, now: number) {
    const map = deps.maps.get(a.body.zone) ?? fail("farm.invalid_tile");
    const t = { tx: a.tileX, ty: a.tileY };
    if (!same(t, frontTile(map, a.body, a.body.facing, BALANCE.actions.rangeTiles)) && !same(t, standingTile(map, a.body))) fail("farm.out_of_range");
    const taken = await withTx(db, async (tx) => {
      const all = await tx.select().from(groundItems)
        .where(and(eq(groundItems.zone, map.id), eq(groundItems.tx, t.tx), eq(groundItems.ty, t.ty), gt(groundItems.createdAt, expiredAt(now))))
        .orderBy(asc(groundItems.id)).for("update");
      // ของบนสะพานเก็บจากใต้สะพานไม่ได้ (และกลับกัน)
      const me = { level: a.body.level, tile: standingTile(map, a.body) };
      const rows = all.filter((r) => levelsReach(map, me, { level: r.level, tile: t }));
      if (!rows.length) return fail("inventory.nothing_here");
      const row = rows.find((r) => r.reservedFor == null || r.reservedFor === a.playerId || !r.reservedUntil || r.reservedUntil.getTime() <= now);
      if (!row) return fail("inventory.reserved");
      const aged = row.agedSeconds + Math.max(0, now - row.agedAt.getTime()) / 1000 * BALANCE.spoilage.rateMultiplier.backpack;
      await deps.farm.putInBackpack(tx, a.playerId, { itemId: row.itemId, star: row.star as Star, rotten: row.rotten, count: row.qty, agedHours: aged / 3600 }, now);
      await tx.delete(groundItems).where(eq(groundItems.id, row.id));
      return row;
    });
    deps.listener.removed(taken.id);
    return { itemId: taken.itemId, qty: taken.qty, star: taken.star };
  }

  return {
    dropTx,
    /** แจ้งห้องว่ามีของใหม่บนพื้น (เรียกหลัง Tx ที่ dropTx สำเร็จ) */
    announce: (rows: GroundRow[]) => rows.forEach((r) => deps.listener.added(r)),
    pickup,
    /** ลบของที่ไม่มีใครเก็บจนหมดเวลา (ห้องเรียกเป็นระยะ) · คืนจำนวนกองที่ลบ */
    async sweep(db: Database, now: number) {
      const gone = await db.delete(groundItems).where(lte(groundItems.createdAt, expiredAt(now))).returning({ id: groundItems.id });
      gone.forEach((r) => deps.listener.removed(r.id));
      return gone.length;
    },
    list: (db: Database, now = Date.now()) => db.select().from(groundItems).where(gt(groundItems.createdAt, expiredAt(now))).orderBy(asc(groundItems.id)),
  };
}
export type Ground = ReturnType<typeof createGround>;
