// ลองตัวแยกรูปจากคอมเมนต์ (pnpm try:art-sweep) — ไม่ต่อเน็ต ไม่แตะ GitHub
import { parseImages, parseLabelled } from "./lib/sweep.js";
import { loadSets, sheetLabels, sheetPrompt, validateSets, framesOf } from "./lib/sets.js";

const A = "https://github.com/user-attachments/assets/aaa";
const B = "https://github.com/user-attachments/assets/bbb";
const cases: [string, string, string][] = [
  ["มีป้ายตามที่ issue สอน", `ระยะโต\n![image](${A})\n\nไอคอน\n![image](${B})`, "stages,icons"],
  ["ป้ายสลับลำดับ", `ไอคอนครับ\n![image](${B})\nระยะโต\n![image](${A})`, "icons,stages"],
  ["ไม่มีป้าย 2 รูป → ตามลำดับ", `ส่งงานครับ\n![image](${A}) ![image](${B})`, "stages,icons"],
  ["รูปเดียวไม่มีป้าย → ระยะโต", `แก้ใหม่ครับ\n![image](${A})`, "stages"],
  ["รูปเดียวบอกว่าไอคอน", `ส่งไอคอนใหม่\n![image](${B})`, "icons"],
  ["แบบ <img> ของ GitHub", `ระยะโต <img width="512" alt="Image" src="${A}" />\nไอคอน <img alt="Image" src="${B}">`, "stages,icons"],
  ["มีป้ายแค่รูปที่สอง", `![image](${A})\nอันนี้ไอคอน\n![image](${B})`, "stages,icons"],
  ["ไม่มีรูป", "รับครับ", ""],
];
let pass = 0;
for (const [name, body, want] of cases) {
  const got = parseImages(body).map((i) => i.kind).join(",");
  const ok = got === want;
  if (ok) pass++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok ? "" : ` (ได้ ${got || "-"} ต้องการ ${want || "-"})`}`);
}

// งานกลุ่ม (art/sets.json)
const sets = loadSets();
const furn = sets.find((s) => s.slug === "furniture-home")!;
const nat = sets.find((s) => s.slug === "map-nature")!;
const trees = sets.find((s) => s.slug === "trees")!;
const L = sheetLabels(furn);
const NL = sheetLabels(nat);
const groupCases: [string, string, ReturnType<typeof sheetLabels>, string][] = [
  ["กลุ่ม: ป้ายชื่อไทยเหนือรูป", `เตียง\n![image](${A})\nโต๊ะ\n![image](${B})`, L, "bed,table"],
  ["กลุ่ม: ป้าย slug อังกฤษ", `chair\n<img alt="x" src="${A}">`, L, "chair"],
  ["กลุ่ม: ไม่มีป้าย → ไม่เดา", `ส่งครับ\n![image](${A})`, L, "-"],
  ["กลุ่ม: ชื่อยาวชนะ (หินใหญ่ ไม่ใช่ หินเล็ก)", `หินใหญ่ครับ\n![image](${A})`, NL, "boulder"],
  ["กลุ่ม: พุ่มไม้ใหญ่ vs พุ่มไม้เล็ก", `พุ่มไม้เล็ก\n![image](${A})\nพุ่มไม้ใหญ่\n![image](${B})`, NL, "bush-small,bush-large"],
  ["กลุ่ม: ของกลางผัก 3 ชิ้นในคอมเมนต์เดียว", `ผักเน่า\n![image](${A})\nผักเหี่ยว\n![image](${B})\nปุ๋ยหมัก\n![image](${A})`, sheetLabels(sets.find((s) => s.slug === "crop-shared")!), "rotten-crop,withered-crop,compost-bag"],
  ["กลุ่ม: alias ของชื่อชิ้น", `ต้นมะพร้าวใหญ่\n![image](${A})\nต้นมะพร้าวเล็ก\n![image](${B})\nท้อนไม้ล้ม\n![image](${A})`, sheetLabels(trees), "tree-palm,tree-palm-young,tree-log"],
];
for (const [name, body, labels, want] of groupCases) {
  const got = parseLabelled(body, labels).map((i) => i.key ?? "-").join(",");
  const ok = got === want;
  if (ok) pass++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok ? "" : ` (ได้ ${got} ต้องการ ${want})`}`);
}
const shared = sets.find((s) => s.slug === "crop-shared")!;
const bad = validateSets(sets);
const checks: [string, boolean][] = [
  [`art/sets.json ถูกรูปแบบ${bad.length ? ` (${bad.join(" · ")})` : ""}`, bad.length === 0],
  ["prompt ฤดูมีคำสั่ง 4 แถว", sheetPrompt(nat.sheets[0]).includes("FOUR rows")],
  ["prompt ของไม่มีฤดูไม่มีคำสั่งแถว", !sheetPrompt(furn.sheets[0]).includes("FOUR rows")],
  ["ของกลางผัก (#105): 3 ชิ้น ชิ้นละ 1 ช่อง prompt สั่งวาดชิ้นเดียว", shared.issue === 105 && shared.sheets.length === 3 && shared.sheets.every((s) => framesOf(s) === 1 && sheetPrompt(s).includes("exactly ONE object"))],
  ["หญ้าสูง 3 แบบ × 4 ฤดู = 12 ช่อง", framesOf(nat.sheets[0]) === 12],
];
for (const [name, ok] of checks) {
  if (ok) pass++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}`);
}
const total = cases.length + groupCases.length + checks.length;
console.log(`\n${pass}/${total} ผ่าน`);
process.exit(pass === total ? 0 : 1);
