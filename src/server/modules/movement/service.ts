import { blocked, boatBlocked, boxOf, crossEdge, doorAt, OUTSIDE, step, type Facing, type GameMap, type Level, type MoveIntent, type MoveParams } from "../../../shared/tilemap.js";
import type { BoatFacing, PlayerState } from "../../../shared/state.js";
import { lotFront, placeBuilding, type BuildingKind } from "../../../shared/town.js";

/**
 * เดินแบบ server ตัดสิน (มติ docs/tech/19 ข้อ 0.7 · #38)
 * client ส่งแค่ทิศ → เก็บเป็นเจตนา → ทุก tick (20 Hz) server ขยับ/ชน/เข้าประตูเอง
 * ไม่ผูก Colyseus (รับ PlayerState ที่เป็นแค่ object มี x,y,zone) — ทดสอบได้
 */
type Mover = Pick<PlayerState, "zone" | "x" | "y" | "facing" | "moving" | "away"> & {
  level?: Level;
  sprinting?: boolean;
  boating?: boolean;
  boatFacing?: BoatFacing;
};

export function createMovement(maps: Map<string, GameMap>, params: MoveParams, start: { zone: string; spawn: string }) {
  const startMap = maps.get(start.zone);
  if (!startMap?.spawns.has(start.spawn)) throw new Error(`movement: ไม่มีจุดเกิด ${start.zone}/${start.spawn}`);
  const intents = new Map<string, MoveIntent>();
  /** ตัวละครในโลก (id = sessionId) — ให้โมดูลอื่นอ่านตำแหน่งที่ server ตัดสิน เช่น ระยะ Action ฟาร์ม */
  const bodies = new Map<string, Mover>();
  const STOP: MoveIntent = { dx: 0, dy: 0 };
  /** ช้าลงชั่วคราว (โดนหวด D3) — id → ตัวคูณความเร็ว ถึงเวลา */
  const slows = new Map<string, { mult: number; until: number }>();
  const DIR: Record<Facing, MoveIntent> = { up: { dx: 0, dy: -1 }, down: { dx: 0, dy: 1 }, left: { dx: -1, dy: 0 }, right: { dx: 1, dy: 0 } };
  const boatFacingOf = (i: MoveIntent): BoatFacing => {
    if (i.dx > 0 && i.dy < 0) return "up-right";
    if (i.dx > 0 && i.dy > 0) return "down-right";
    if (i.dx < 0 && i.dy < 0) return "up-left";
    if (i.dx < 0 && i.dy > 0) return "down-left";
    if (i.dx > 0) return "right";
    if (i.dx < 0) return "left";
    if (i.dy > 0) return "down";
    return "up";
  };

  const placeAt = (p: Mover, zone: string, spawn: string) => {
    const pos = maps.get(zone)!.spawns.get(spawn)!;
    p.zone = zone; p.x = pos.x; p.y = pos.y; p.level = pos.level ?? 0;
    p.boating = false;
    p.boatFacing = "down";
  };
  const slideBoat = (map: GameMap, from: number, delta: number, box: (position: number) => ReturnType<typeof boxOf>) => {
    if (!delta) return from;
    const direction = Math.sign(delta);
    const distance = Math.abs(delta);
    if (!boatBlocked(map, box(from + delta), 0)) return from + delta;
    let safe = 0, blockedDistance = distance;
    for (let i = 0; i < 16; i++) {
      const mid = (safe + blockedDistance) / 2;
      if (boatBlocked(map, box(from + direction * mid), 0)) blockedDistance = mid;
      else safe = mid;
    }
    return from + direction * safe;
  };
  const boatStep = (map: GameMap, p: Mover, i: MoveIntent, dtMs: number, pp: MoveParams): Mover => {
    if (!i.dx && !i.dy) return p;
    const len = Math.hypot(i.dx, i.dy);
    const dist = (pp.speedTilesPerSec * map.tile * dtMs) / 1000;
    const parts = Math.max(1, Math.ceil(dist / (map.tile / 2)));
    let x = p.x, y = p.y;
    for (let n = 0; n < parts; n++) {
      const vx = (i.dx / len) * (dist / parts), vy = (i.dy / len) * (dist / parts);
      x = slideBoat(map, x, vx, (nextX) => boxOf({ x: nextX, y }, pp));
      y = slideBoat(map, y, vy, (nextY) => boxOf({ x, y: nextY }, pp));
    }
    return { ...p, x, y, level: 0 };
  };

  /** เข้าประตู — `@outside` = ออกไปหน้าอาคารที่ห้องนี้เป็นของ (อาคารยังไม่ถูกวาง = อยู่ที่เดิม) */
  const enter = (p: Mover, from: GameMap, targetMap: string, targetSpawn: string) => {
    if (targetMap !== OUTSIDE) return placeAt(p, targetMap, targetSpawn);
    const o = from.outside;
    if (o) { p.zone = o.map; p.x = o.x; p.y = o.y; p.level = o.level; }
  };
  const atDock = (id: string) => {
    const p = bodies.get(id), map = p && maps.get(p.zone);
    if (!p || !map) return false;
    const y = p.y - params.hitbox.h / 2;
    return map.boatDocks.some((d) => d.level === (p.level ?? 0) && p.x >= d.x && p.x < d.x + d.w && y >= d.y && y < d.y + d.h);
  };
  const returnToDock = (id: string): boolean => {
    const p = bodies.get(id);
    if (!p) return false;
    p.boating = false;
    intents.delete(id);
    let map = maps.get(p.zone);
    let dock = map?.boatDocks.find((d) => d.level === (p.level ?? 0));
    if (!dock) {
      for (const candidate of maps.values()) {
        dock = candidate.boatDocks[0];
        if (dock) { map = candidate; break; }
      }
    }
    if (!dock || !map) { placeAt(p, start.zone, start.spawn); return true; }
    p.zone = map.id;
    p.x = dock.x + dock.w / 2;
    p.y = dock.y + dock.h;
    p.level = dock.level;
    p.moving = false;
    p.facing = "down";
    return true;
  };

  return {
    maps,
    /** แมปเริ่มต้น (แปลงฟาร์มของผู้เล่นใหม่ก็แจกในแมปนี้ — #78) */
    startZone: start.zone,
    /** ผู้เล่นใหม่ — วางที่จุดเกิด (ตำแหน่งล่าสุดจาก DB รอ auth #37) */
    spawn(p: Mover, id?: string) { placeAt(p, start.zone, start.spawn); if (id) bodies.set(id, p); },
    /** วาร์ปสำหรับโหมดทดสอบในเครื่อง (dev.teleport เท่านั้น — ปิดบน production) */
    teleport(id: string, zone: string): boolean {
      const p = bodies.get(id);
      const map = maps.get(zone);
      if (!p || !map) return false;
      const firstSpawn = [...map.spawns.keys()][0];
      p.boating = false;
      p.moving = false;
      intents.delete(id);
      if (firstSpawn) {
        placeAt(p, zone, firstSpawn);
      } else {
        p.zone = zone;
        p.x = Math.floor(map.widthPx / 2);
        p.y = Math.floor(map.heightPx / 2);
        p.level = 0;
      }
      return true;
    },
    /** ตำแหน่ง/ทิศปัจจุบัน (ของจริงจาก server) — null = ไม่อยู่ในโลก */
    locate(id: string): Readonly<Mover> | null { return bodies.get(id) ?? null; },
    /** ออกจากโลกจริง */
    remove(id: string) { intents.delete(id); bodies.delete(id); slows.delete(id); },
    /** เป็นเรืออยู่ในพื้นที่ท่าหรือฝั่งที่กำหนดไหม */
    atDock,
    /** ขึ้นเรือสาธารณะที่ท่า/ฝั่งที่กำหนด — คืน false ถ้าไม่อยู่จุดที่อนุญาต */
    enterBoat(id: string): boolean {
      const p = bodies.get(id), map = p && maps.get(p.zone);
      if (!p || !map) return false;
      if (!map.boatDocks.some((d) => (d.level ?? 0) === (p.level ?? 0) && p.x >= d.x && p.x < d.x + d.w && p.y - params.hitbox.h / 2 >= d.y && p.y - params.hitbox.h / 2 < d.y + d.h)) return false;
      p.boating = true;
      p.boatFacing = "down";
      p.moving = false;
      intents.delete(id);
      return true;
    },
    /** ลงเรือเฉพาะจุดปลอดภัย */
    exitBoat(id: string): boolean {
      const p = bodies.get(id);
      if (!p?.boating) return false;
      if (!atDock(id)) return false;
      p.boating = false;
      p.moving = false;
      intents.delete(id);
      return true;
    },
    /** โซนตกปลาใต้เรือ/ฝั่งปัจจุบัน */
    fishingZone(id: string): "nearshore" | "offshore" | "reef" | null {
      const p = bodies.get(id), map = p && maps.get(p.zone);
      if (!p || !map) return null;
      const cx = p.x, cy = p.y - params.hitbox.h / 2;
      return map.fishingZones.find((z) => (z.level ?? 0) === (p.level ?? 0) && cx >= z.x && cx < z.x + z.w && cy >= z.y && cy < z.y + z.h)?.kind ?? null;
    },
    /** snapshot เรือทุกคนสำหรับ sync state */
    boats(): Iterable<[string, Mover]> {
      return [...bodies].filter(([_, p]) => !!p.boating);
    },
    /** หมด reconnect/logout: คืนเรือและวางผู้เล่นที่จุดปลอดภัย */
    returnToDock,
    /** Town Era / A5 reset: เรือทุกลำกลับท่าและผู้เล่นลงเรือที่จุดปลอดภัย ไม่ทิ้งกลางน้ำ */
    resetBoatsToDock(): number {
      let count = 0;
      for (const [id, p] of bodies) if (p.boating) {
        if (returnToDock(id)) count++;
      }
      return count;
    },
    /** ช้าลงเหลือ `mult` เท่าจนถึง `until` (ทับของเดิม) */
    slow(id: string, mult: number, until: number) { slows.set(id, { mult, until }); },
    /**
     * กระเด็น `tiles` ช่องไปทาง `dir` (โดนหวด) — ชนกำแพงหยุดชิดกำแพง · ปลายทางเป็นประตู = ไม่กระเด็น (กันวาร์ปข้ามแมป)
     * คืน true ถ้าขยับจริง
     */
    knockback(id: string, dir: Facing, tiles: number): boolean {
      const p = bodies.get(id);
      const map = p && maps.get(p.zone);
      if (!p || !map) return false;
      const to = step(map, p, DIR[dir], (tiles * 1000) / params.speedTilesPerSec, params);
      if (doorAt(map, boxOf(to, params), to.level) || (to.x === p.x && to.y === p.y)) return false;
      p.x = to.x; p.y = to.y; p.level = to.level ?? 0;
      return true;
    },
    /**
     * สร้าง/เปลี่ยน/รื้ออาคารบนล็อตตอนเกมเดินอยู่ (Town Era · `null` = รื้อ) — คนที่ยืนตรงนั้นถูกย้ายมาหน้าอาคาร ไม่ติดในกำแพง
     * คนที่อยู่ในห้องของอาคารเดิมไม่ถูกไล่ เดินออกประตูมาที่หน้าล็อตได้ตามปกติ
     */
    setLot(kinds: Record<string, BuildingKind>, zone: string, lot: string, building: string | null) {
      placeBuilding(maps, kinds, zone, lot, building);
      const map = maps.get(zone)!, at = lotFront(map, lot);
      for (const p of bodies.values()) if (p.zone === zone && blocked(map, boxOf(p, params), p.level)) { p.x = at.x; p.y = at.y; p.level = at.level; }
    },
    setIntent(id: string, i: MoveIntent) { intents.set(id, i); },
    stop(id: string) { intents.delete(id); },
    /** 1 tick: ขยับทุกคนตามเจตนา · ชนกำแพง/ขอบแมป · เหยียบประตู = ย้ายแมป */
    tick(
      players: Iterable<[string, Mover]>,
      dtMs: number,
      now = Date.now(),
      sprint?: { mult: number; trySprint: (sessionId: string, dtMs: number) => boolean },
    ) {
      for (const [id, p] of players) {
        const i = p.away ? STOP : intents.get(id) ?? STOP;
        p.moving = !!(i.dx || i.dy);
        if (!p.moving) {
          p.sprinting = false;
          continue;
        }
        p.facing = i.dx ? (i.dx > 0 ? "right" : "left") : i.dy > 0 ? "down" : "up";
        if (p.boating) p.boatFacing = boatFacingOf(i);
        const map = maps.get(p.zone);
        if (!map) continue;
        const sl = slows.get(id);
        if (sl && now >= sl.until) slows.delete(id);
        const slowed = Boolean(sl && now < sl.until);
        const isSprinting = Boolean(!p.boating && i.sprint && !slowed && sprint?.trySprint(id, dtMs));
        p.sprinting = isSprinting;
        let mult = slowed && sl ? sl.mult : 1;
        if (isSprinting && sprint) mult *= sprint.mult;
        const pp = mult !== 1 ? { ...params, speedTilesPerSec: params.speedTilesPerSec * mult } : params;
        const next = p.boating ? boatStep(map, p, i, dtMs, pp) : step(map, p, i, dtMs, pp);
        p.x = next.x; p.y = next.y; p.level = next.level ?? 0;
        if (p.boating) {
          const c = crossEdge(map, p, i, params);
          if (c) { p.zone = c.map; p.x = c.x; p.y = c.y; p.level = c.level; }
          continue;
        }
        const d = doorAt(map, boxOf(p, params), p.level);
        if (d) { enter(p, map, d.targetMap, d.targetSpawn); continue; }
        const c = crossEdge(map, p, i, params); // เดินข้ามไปชิ้นแมปถัดไป
        if (c) { p.zone = c.map; p.x = c.x; p.y = c.y; p.level = c.level; }
      }
    },
  };
}
export type Movement = ReturnType<typeof createMovement>;
