import type { Request, Response } from "express";
import { z } from "zod";
import { GameError } from "../../core/errors.js";
import type { GameModule } from "../../core/module.js";
import { runtime } from "../../core/runtime.js";
import { getAccounts } from "../account/index.js";
import {
  acceptGuardContract,
  cancelGuardContract,
  createGuardContract,
  listGuardContracts,
} from "./service.js";

const createBody = z.object({
  guardId: z.number().int().min(1),
  wage: z.number().int().min(0).max(1_000_000).default(0),
  durationSeconds: z.number().int().min(60).max(86_400),
}).strict();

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

function sendError(res: Response, err: unknown) {
  if (err instanceof GameError) {
    const status = err.code === "contracts.not_found" ? 404 : err.code === "not_allowed" ? 403 : 400;
    res.status(status).json({ ok: false, code: err.code });
    return;
  }
  throw err;
}

/** Domain F (F1): สัญญาจ้างบอดี้การ์ดเฝ้าฟาร์มพร้อมระบบพักเงินกลาง (Escrow) */
export const contractsModule: GameModule = {
  id: "contracts",
  domain: "F",
  routes: (app) => {
    app.get("/api/contracts", async (req, res) => {
      const auth = await requirePlayer(req);
      if (!auth.ok) {
        res.status(auth.status).json({ ok: false, code: auth.code });
        return;
      }
      const contracts = await listGuardContracts(runtime().db, auth.playerId);
      res.json({ ok: true, contracts });
    });

    app.post("/api/contracts", async (req, res) => {
      const auth = await requirePlayer(req);
      if (!auth.ok) {
        res.status(auth.status).json({ ok: false, code: auth.code });
        return;
      }
      const parsed = createBody.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ ok: false, code: "invalid_payload" });
        return;
      }
      try {
        const contract = await createGuardContract(runtime().db, {
          employerId: auth.playerId,
          ...parsed.data,
        });
        res.status(201).json({ ok: true, contract });
      } catch (err) {
        sendError(res, err);
      }
    });

    app.post("/api/contracts/:id/accept", async (req, res) => {
      const auth = await requirePlayer(req);
      if (!auth.ok) {
        res.status(auth.status).json({ ok: false, code: auth.code });
        return;
      }
      const contractId = Number(req.params.id);
      if (!Number.isInteger(contractId) || contractId <= 0) {
        res.status(400).json({ ok: false, code: "invalid_payload" });
        return;
      }
      try {
        const contract = await acceptGuardContract(runtime().db, { contractId, guardId: auth.playerId });
        res.json({ ok: true, contract });
      } catch (err) {
        sendError(res, err);
      }
    });

    app.post("/api/contracts/:id/cancel", async (req, res) => {
      const auth = await requirePlayer(req);
      if (!auth.ok) {
        res.status(auth.status).json({ ok: false, code: auth.code });
        return;
      }
      const contractId = Number(req.params.id);
      if (!Number.isInteger(contractId) || contractId <= 0) {
        res.status(400).json({ ok: false, code: "invalid_payload" });
        return;
      }
      try {
        const contract = await cancelGuardContract(runtime().db, { contractId, actorId: auth.playerId });
        res.json({ ok: true, contract });
      } catch (err) {
        sendError(res, err);
      }
    });
  },
};
