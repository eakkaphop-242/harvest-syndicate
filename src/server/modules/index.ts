import { registerModule } from "../core/registry.js";
import { devModule } from "./dev/index.js";
import { marketModule } from "./market/index.js";
import { worldModule } from "./world/index.js";

// เพิ่มโมดูลของแต่ละ Domain ที่นี่ (หนึ่งบรรทัดต่อโมดูล) — ดู docs/tech/19-tech-foundation.md
export function registerAllModules() {
  registerModule(worldModule);
  registerModule(marketModule);
  if (process.env.NODE_ENV !== "production") registerModule(devModule); // ลอง protocol บนเครื่อง
}
