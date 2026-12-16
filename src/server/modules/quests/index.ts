import type { Request } from "express";
import { z } from "zod";
import { GameError } from "../../core/errors.js";
import type { GameModule } from "../../core/module.js";
import { runtime } from "../../core/runtime.js";
import { getAccounts } from "../account/index.js";
import { getFarm } from "../farm/index.js";
import { calendar } from "../world/clock.js";
import { deliverQuest, listQuestsAndAffinity, talkToNpc } from "./service.js";
import { getAllSkills, getFarmingSkill } from "./skills.js";

const TalkBody = z.object({
  npcId: z.enum(["mint", "mochi"]),
});

const DeliverBody = z.object({
  questId: z.number().int().positive(),
});

function bearerOf(req: Request): string | null {
  const h = req.headers.authorization;
  return h && /^Bearer\s+/i.test(h) ? h.replace(/^Bearer\s+/i, "").trim() : null;
}

async function requirePlayer(req: Request): Promise<{ ok: true; playerId: number } | { ok: false; status: number; code: string }> {
  const auth = await getAccounts().authenticate({
    bearer: bearerOf(req),
    cookieHeader: req.headers.cookie,
    origin: req.headers.origin ?? null,
    safeMethod: req.method === "GET",
  });
  if (!auth.ok) return { ok: false, status: 401, code: auth.code };
  if (auth.playerId == null) return { ok: false, status: 403, code: "account.no_character" };
  return { ok: true, playerId: auth.playerId };
}

const seasonAt = (t: number) => calendar(t, runtime().world.epoch).season;

/** Domain E/F: ทักษะฟาร์ม (E1) + การ์ดคำขอ NPC & ความสนิท (F10) */
export const questsModule: GameModule = {
  id: "quests",
  domain: "F",
  routes: (r) => {
    r.get("/skills", async (req, res) => {
      const me = await requirePlayer(req);
      if (!me.ok) return res.status(me.status).json({ ok: false, code: me.code });
      const [farming, skills] = await Promise.all([
        getFarmingSkill(runtime().db, me.playerId),
        getAllSkills(runtime().db, me.playerId),
      ]);
      res.json({ ok: true, farming, skills });
    });

    r.get("/quests", async (req, res) => {
      const me = await requirePlayer(req);
      if (!me.ok) return res.status(me.status).json({ ok: false, code: me.code });
      const data = await listQuestsAndAffinity(runtime().db, me.playerId, Date.now());
      res.json({ ok: true, ...data });
    });

    r.post("/quests/talk", async (req, res) => {
      const me = await requirePlayer(req);
      if (!me.ok) return res.status(me.status).json({ ok: false, code: me.code });
      const parsed = TalkBody.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ ok: false, code: "invalid_payload" });
      const result = await talkToNpc(
        runtime().db,
        { seasonAt, putInBackpack: (tx, playerId, item, now) => getFarm().putInBackpack(tx, playerId, item, now) },
        { playerId: me.playerId, npcId: parsed.data.npcId },
        Date.now(),
      );
      res.json({ ok: true, ...result });
    });

    r.post("/quests/deliver", async (req, res) => {
      const me = await requirePlayer(req);
      if (!me.ok) return res.status(me.status).json({ ok: false, code: me.code });
      const parsed = DeliverBody.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ ok: false, code: "invalid_payload" });
      try {
        const result = await deliverQuest(
          runtime().db,
          { seasonAt, putInBackpack: (tx, playerId, item, now) => getFarm().putInBackpack(tx, playerId, item, now) },
          { playerId: me.playerId, questId: parsed.data.questId },
          Date.now(),
        );
        res.json({ ok: true, ...result });
      } catch (err) {
        if (err instanceof GameError) {
          return res.status(400).json({ ok: false, code: err.code });
        }
        throw err;
      }
    });
  },
};
