import type { Request } from "express";
import { z } from "zod";
import { TOOL_KINDS } from "../../../shared/upgrades.js";
import { GameError } from "../../core/errors.js";
import type { GameModule } from "../../core/module.js";
import { runtime } from "../../core/runtime.js";
import { getAccounts } from "../account/index.js";
import { eatCropFromBackpack, expandLand, getUpgradesState, listZoneLandLevels, upgradeTool } from "./service.js";

const upgradeToolBody = z.object({
  kind: z.enum(TOOL_KINDS),
});

const eatBody = z.object({
  slot: z.number().int().min(0).max(99),
});

function bearerOf(req: Request): string | null {
  const h = req.headers.authorization;
  return h && /^Bearer\s+/i.test(h) ? h.replace(/^Bearer\s+/i, "").trim() : null;
}

async function requirePlayer(req: Request): Promise<{ ok: true; playerId: number } | { ok: false; status: number; code: string }> {
  const auth = await getAccounts().authenticate({
    bearer: bearerOf(req),
    cookieHeader: req.headers.cookie,
    origin: req.headers.origin,
  });
  if (!auth.ok) return { ok: false, status: auth.code === "account.bad_origin" ? 403 : 401, code: auth.code };
  if (auth.playerId == null) return { ok: false, status: 403, code: "account.no_character" };
  return { ok: true, playerId: auth.playerId };
}

export const upgradesModule: GameModule = {
  id: "upgrades",
  domain: "B",
  routes: (app) => {
    app.get("/api/upgrades", async (req, res) => {
      const auth = await requirePlayer(req);
      if (!auth.ok) {
        res.status(auth.status).json({ code: auth.code });
        return;
      }
      const state = await getUpgradesState(runtime().db, auth.playerId);
      res.json(state);
    });

    app.get("/api/land/levels", async (req, res) => {
      const zone = typeof req.query.zone === "string" && req.query.zone.length > 0 ? req.query.zone : "farm-lane-1";
      const levels = await listZoneLandLevels(runtime().db, zone);
      res.json({ zone, levels });
    });

    app.post("/api/upgrades/tool", async (req, res) => {
      const auth = await requirePlayer(req);
      if (!auth.ok) {
        res.status(auth.status).json({ code: auth.code });
        return;
      }
      const parsed = upgradeToolBody.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ code: "invalid_payload" });
        return;
      }
      try {
        const result = await upgradeTool(runtime().db, auth.playerId, parsed.data.kind);
        res.json({ ok: true, ...result });
      } catch (err) {
        if (err instanceof GameError) {
          res.status(400).json({ code: err.code });
          return;
        }
        throw err;
      }
    });

    app.post("/api/upgrades/land", async (req, res) => {
      const auth = await requirePlayer(req);
      if (!auth.ok) {
        res.status(auth.status).json({ code: auth.code });
        return;
      }
      try {
        const result = await expandLand(runtime().db, auth.playerId);
        res.json({ ok: true, ...result });
      } catch (err) {
        if (err instanceof GameError) {
          res.status(400).json({ code: err.code });
          return;
        }
        throw err;
      }
    });

    app.post("/api/inventory/eat", async (req, res) => {
      const auth = await requirePlayer(req);
      if (!auth.ok) {
        res.status(auth.status).json({ code: auth.code });
        return;
      }
      const parsed = eatBody.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ code: "invalid_payload" });
        return;
      }
      try {
        const result = await eatCropFromBackpack(runtime().db, auth.playerId, parsed.data.slot);
        res.json({ ok: true, ...result });
      } catch (err) {
        if (err instanceof GameError) {
          res.status(400).json({ code: err.code });
          return;
        }
        throw err;
      }
    });
  },
};
