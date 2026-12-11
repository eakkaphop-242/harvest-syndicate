import { createServer } from "node:http";
import path from "node:path";
import express from "express";
import { Server } from "@colyseus/core";
import { WebSocketTransport } from "@colyseus/ws-transport";
import { config } from "./core/config.js";
import { allJobs, allModules } from "./core/registry.js";
import { setRuntime } from "./core/runtime.js";
import { createScheduler } from "./core/scheduler.js";
import { openDatabase } from "./db/open.js";
import { registerAllModules } from "./modules/index.js";
import { calendar } from "./modules/world/clock.js";
import { initWorld } from "./modules/world/service.js";
import { TownRoom } from "./rooms/TownRoom.js";

registerAllModules();

// 1) DB + migration  2) สถานะโลก  3) scheduler  4) HTTP/WebSocket
const { db, kind } = await openDatabase();
const world = await initWorld(db, { epochOverride: config.WORLD_EPOCH ? Date.parse(config.WORLD_EPOCH) : undefined });
setRuntime({ db, world });
createScheduler(db, world.epoch, allJobs(), (r) => {
  if (r.status === "done") console.log(`[job] ${r.job} งวด ${r.period} เสร็จ`);
  if (r.status === "failed") console.error(`[job] ${r.job} งวด ${r.period} พัง`, r.error);
}).start(config.SCHEDULER_TICK_SECONDS * 1000);

const app = express();
const api = express.Router();
for (const m of allModules()) m.routes?.(api);
app.use("/api", api);
app.use(express.static(path.resolve("dist/client")));

const httpServer = createServer(app);
const gameServer = new Server({ transport: new WebSocketTransport({ server: httpServer, maxPayload: config.WS_MAX_PAYLOAD_BYTES }) });
gameServer.define("town", TownRoom);

await gameServer.listen(config.PORT);
const cal = calendar(Date.now(), world.epoch);
console.log(`Harvest Syndicate listening on :${config.PORT} (modules: ${allModules().map((m) => m.id).join(", ")} · DB: ${kind})`);
console.log(`โลกเริ่ม ${new Date(world.epoch).toISOString()} · ตอนนี้ ปี ${cal.year} เดือน ${cal.month} วันที่ ${cal.dayOfMonth} (${cal.season})`);
