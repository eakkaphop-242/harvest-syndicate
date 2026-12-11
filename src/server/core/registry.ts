import { MESSAGE_NAME } from "../../shared/protocol.js";
import type { GameModule, MessageDef } from "./module.js";

const modules: GameModule[] = [];

export function registerModule(m: GameModule) {
  if (modules.some((x) => x.id === m.id)) throw new Error(`duplicate module id: ${m.id}`);
  const seen = new Set(allMessages().map((x) => x.name));
  for (const msg of m.messages ?? []) {
    if (!msg.name.startsWith(`${m.id}.`)) throw new Error(`message "${msg.name}" must start with "${m.id}."`);
    if (!MESSAGE_NAME.test(msg.name)) throw new Error(`message "${msg.name}" must match <module>.<action>`);
    if (seen.has(msg.name)) throw new Error(`duplicate message: ${msg.name}`);
    seen.add(msg.name);
  }
  for (const j of m.jobs ?? []) {
    if (!j.name.startsWith(`${m.id}.`)) throw new Error(`job "${j.name}" must start with "${m.id}."`);
  }
  modules.push(m);
}

export const allModules = (): readonly GameModule[] => modules;
export const allMessages = (): MessageDef[] => modules.flatMap((m) => m.messages ?? []);
export const allJobs = () => modules.flatMap((m) => m.jobs ?? []);
