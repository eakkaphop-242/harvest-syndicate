import { registerModule } from "../core/registry.js";
import { accountModule } from "./account/index.js";
import { devModule } from "./dev/index.js";
import { farmModule } from "./farm/index.js";
import { inventoryModule } from "./inventory/index.js";
import { marketModule } from "./market/index.js";
import { movementModule } from "./movement/index.js";
import { crimeModule } from "./crime/index.js";
import { worldModule } from "./world/index.js";
import { boatModule } from "./boat/index.js";
import { fishingModule } from "./fishing/index.js";
import { questsModule } from "./quests/index.js";
import { upgradesModule } from "./upgrades/index.js";
import { chatModule } from "./chat/index.js";
import { foragingModule } from "./foraging/index.js";
import { contractsModule } from "./contracts/index.js";

// เพิ่มโมดูลของแต่ละ Domain ที่นี่ (หนึ่งบรรทัดต่อโมดูล) — ดู docs/tech/19-tech-foundation.md
export function registerAllModules() {
  registerModule(worldModule);
  registerModule(accountModule);
  registerModule(marketModule);
  registerModule(movementModule);
  registerModule(farmModule);
  registerModule(inventoryModule);
  registerModule(crimeModule);
  registerModule(boatModule);
  registerModule(fishingModule);
  registerModule(questsModule);
  registerModule(upgradesModule);
  registerModule(chatModule);
  registerModule(foragingModule);
  registerModule(contractsModule);
  if (process.env.NODE_ENV !== "production") registerModule(devModule); // ลอง protocol บนเครื่อง
}
