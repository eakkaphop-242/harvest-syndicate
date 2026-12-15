import { config } from "../../core/config.js";
import { log } from "../../core/log.js";
import type { GameModule } from "../../core/module.js";
import { runtime } from "../../core/runtime.js";
import { getFarm } from "../farm/index.js";
import { getMovement } from "../movement/index.js";
import { calendar } from "../world/clock.js";
import { createAccounts, type Accounts } from "./service.js";
import { grantStarterKit, type StarterDeps } from "./starter.js";

/** ห้องเกมลงทะเบียนตัวเตะผู้เล่นไว้ที่นี่ (ลบตัวละคร / ล็อกอินซ้อน / ออกจากระบบ → ตัดออกจากห้อง) */
let kickHook: ((playerId: number) => void) | null = null;
export const onCharacterDeleted = (fn: (playerId: number) => void) => void (kickHook = fn);

let sessionReplacedHook: ((playerId: number) => void) | null = null;
export const onSessionReplaced = (fn: (playerId: number) => void) => void (sessionReplacedHook = fn);

let sessionRevokedHook: ((playerId: number) => void) | null = null;
export const onSessionRevoked = (fn: (playerId: number) => void) => void (sessionRevokedHook = fn);

/** ห้องเกมอ่านกระดานย่านใหม่เมื่อมีตัวละครเกิด/ถูกลบ */
let rosterHook: (() => void) | null = null;
export const onRosterChanged = (fn: () => void) => void (rosterHook = fn);

/** ชุดเริ่มต้น (#78): ฤดูจากนาฬิกาโลก · แปลงในแมปที่มีแปลงฟาร์ม (farm-lane-1 หรือแมปเริ่มต้น) */
const starterPlotZone = () => {
  const m = getMovement();
  const startMap = m.maps.get(m.startZone);
  if (startMap && startMap.plots.size > 0) return m.startZone;
  return m.maps.has("farm-lane-1") ? "farm-lane-1" : m.startZone;
};

const starterDeps = (): StarterDeps => ({
  seasonAt: (t) => calendar(t, runtime().world.epoch).season,
  assignPlot: (tx, playerId, zone) => getFarm().assignPlotTx(tx, playerId, zone),
  zone: starterPlotZone(),
});

let accounts: Accounts | null = null;
export function getAccounts(): Accounts {
  return (accounts ??= createAccounts({
    db: () => runtime().db,
    config: {
      google: config.GOOGLE_CLIENT_ID && config.GOOGLE_CLIENT_SECRET ? { clientId: config.GOOGLE_CLIENT_ID, clientSecret: config.GOOGLE_CLIENT_SECRET } : undefined,
      redirectUris: config.GOOGLE_REDIRECT_URIS,
      allowedOrigins: config.AUTH_ALLOWED_ORIGINS,
      trustProxy: config.TRUST_PROXY,
      sessionTtlDays: config.SESSION_TTL_DAYS,
      devLogin: config.DEV_LOGIN,
      nameMin: config.CHARACTER_NAME_MIN,
      nameMax: config.CHARACTER_NAME_MAX,
      deleteCooldownHours: config.CHARACTER_DELETE_COOLDOWN_HOURS,
    },
    onCharacterCreated: async (tx, playerId, now) => {
      const r = await grantStarterKit(tx, starterDeps(), playerId, now);
      if (r.plot == null) log.warn("แปลงในแมปเริ่มต้นเต็ม — ตัวละครใหม่ยังไม่มีแปลง", { playerId, zone: getMovement().startZone });
    },
    onCharacterDeleted: (id) => kickHook?.(id),
    onSessionReplaced: (id) => sessionReplacedHook?.(id),
    onSessionRevoked: (id) => sessionRevokedHook?.(id),
    onRosterChanged: () => rosterHook?.(),
  }));
}

/** Domain G: บัญชี/ล็อกอิน/ตัวละคร (#37) — HTTP เท่านั้น ไม่มี message ในห้อง */
export const accountModule: GameModule = {
  id: "account",
  domain: "G",
  routes: (r) => getAccounts().routes(r),
};
