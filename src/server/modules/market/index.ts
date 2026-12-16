import type { Request } from "express";
import { z } from "zod";
import { GameError } from "../../core/errors.js";
import type { GameModule } from "../../core/module.js";
import { runtime } from "../../core/runtime.js";
import { billingRules } from "../../../shared/billing.js";
import { getAccounts } from "../account/index.js";
import { getFarm } from "../farm/index.js";
import { calendar } from "../world/clock.js";
import { billingJob, siloValue } from "./billing.js";
import { shippingBinJob } from "./shipping-bin.js";
import { buySeed, getShopCatalog, sellCrop } from "./shop.js";
import { getPlayerMarketSummary, payBillNow } from "./summary.js";

const seasonAt = (t: number) => calendar(t, runtime().world.epoch).season;

const BuySeedBody = z.object({
  itemId: z.string().min(1),
  qty: z.number().int().min(1).max(99),
});

const SellCropBody = z.object({
  slot: z.number().int().min(0),
  itemId: z.string().min(1),
  qty: z.number().int().min(1).max(999),
});

const PayBillBody = z.object({
  billId: z.number().int().positive(),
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

/** Domain C: ตลาด/บิล — Shipping Bin + บิล (#81) + ร้านเมล็ดพันธุ์มิ้นท์และรับซื้อผลผลิตสด */
export const marketModule: GameModule = {
  id: "market",
  domain: "C",
  jobs: [
    shippingBinJob({ seasonAt }),
    billingJob({
      rules: billingRules,
      siloValue,
    }),
  ],
  routes: (r) => {
    r.get("/market/shop", async (req, res) => {
      const me = await requirePlayer(req);
      if (!me.ok) return res.status(me.status).json({ ok: false, code: me.code });
      const now = Date.now();
      const catalog = await getShopCatalog(runtime().db, seasonAt(now), now);
      res.json({ ok: true, ...catalog });
    });

    r.post("/market/buy-seed", async (req, res) => {
      const me = await requirePlayer(req);
      if (!me.ok) return res.status(me.status).json({ ok: false, code: me.code });
      const parsed = BuySeedBody.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ ok: false, code: "invalid_payload" });
      try {
        const result = await buySeed(
          runtime().db,
          { seasonAt, putInBackpack: (tx, playerId, item, now) => getFarm().putInBackpack(tx, playerId, item, now) },
          { playerId: me.playerId, ...parsed.data },
          Date.now(),
        );
        res.json({ ok: true, ...result });
      } catch (err) {
        if (err instanceof GameError) {
          const status = err.code === "ledger.insufficient_funds" || err.code === "farm.backpack_full" || err.code === "farm.wrong_season" ? 400 : 403;
          return res.status(status).json({ ok: false, code: err.code });
        }
        throw err;
      }
    });

    r.post("/market/sell-crop", async (req, res) => {
      const me = await requirePlayer(req);
      if (!me.ok) return res.status(me.status).json({ ok: false, code: me.code });
      const parsed = SellCropBody.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ ok: false, code: "invalid_payload" });
      try {
        const result = await sellCrop(
          runtime().db,
          { seasonAt, putInBackpack: (tx, playerId, item, now) => getFarm().putInBackpack(tx, playerId, item, now) },
          { playerId: me.playerId, ...parsed.data },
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

    r.get("/market/summary", async (req, res) => {
      const me = await requirePlayer(req);
      if (!me.ok) return res.status(me.status).json({ ok: false, code: me.code });
      const summary = await getPlayerMarketSummary(runtime().db, me.playerId, Date.now());
      res.json({ ok: true, ...summary });
    });

    r.post("/market/pay-bill", async (req, res) => {
      const me = await requirePlayer(req);
      if (!me.ok) return res.status(me.status).json({ ok: false, code: me.code });
      const parsed = PayBillBody.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ ok: false, code: "invalid_payload" });
      try {
        const result = await payBillNow(runtime().db, { playerId: me.playerId, billId: parsed.data.billId }, Date.now());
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
