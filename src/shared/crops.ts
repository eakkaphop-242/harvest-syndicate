import type { CropSlot, Season } from "./items.js";

/** Metadata for the approved seasonal crop roster; balance values stay in BALANCE.crops.slots. */
export interface CropDef {
  /** Stable inventory/seed identifier, matching cropItemId(season, slot). */
  id: string;
  nameTh: string;
  nameEn: string;
  season: Season;
  slot: CropSlot;
  /** True when the crop art uses a 32×64 canvas rather than 32×32. */
  tall: boolean;
}

/** Approved roster from #49 / docs/core/14, ordered by season and fast→long slot. */
export const CROPS: readonly CropDef[] = [
  { id: "crop.spring.fast", nameTh: "ต้นหอม", nameEn: "Green Onion", season: "spring", slot: "fast", tall: false },
  { id: "crop.spring.medium", nameTh: "กะหล่ำปลี", nameEn: "Cabbage", season: "spring", slot: "medium", tall: false },
  { id: "crop.spring.regrow", nameTh: "สตรอว์เบอร์รี", nameEn: "Strawberry", season: "spring", slot: "regrow", tall: false },
  { id: "crop.spring.long", nameTh: "เมล่อน", nameEn: "Crown Melon", season: "spring", slot: "long", tall: false },

  { id: "crop.summer.fast", nameTh: "แตงกวา", nameEn: "Cucumber", season: "summer", slot: "fast", tall: false },
  { id: "crop.summer.medium", nameTh: "ข้าวโพดหวาน", nameEn: "Sweet Corn", season: "summer", slot: "medium", tall: true },
  { id: "crop.summer.regrow", nameTh: "บลูเบอร์รี", nameEn: "Blueberry", season: "summer", slot: "regrow", tall: false },
  { id: "crop.summer.long", nameTh: "สับปะรด", nameEn: "Pineapple", season: "summer", slot: "long", tall: true },

  { id: "crop.autumn.fast", nameTh: "กระเทียม", nameEn: "Garlic", season: "autumn", slot: "fast", tall: false },
  { id: "crop.autumn.medium", nameTh: "ข้าวหอมมะลิ", nameEn: "Jasmine Rice", season: "autumn", slot: "medium", tall: true },
  { id: "crop.autumn.regrow", nameTh: "องุ่น", nameEn: "Grape", season: "autumn", slot: "regrow", tall: true },
  { id: "crop.autumn.long", nameTh: "ฟักทอง", nameEn: "Pumpkin", season: "autumn", slot: "long", tall: false },

  { id: "crop.winter.fast", nameTh: "ผักกวางตุ้งฮ่องเต้", nameEn: "Bok Choy", season: "winter", slot: "fast", tall: false },
  { id: "crop.winter.medium", nameTh: "บีตรูต", nameEn: "Beetroot", season: "winter", slot: "medium", tall: false },
  { id: "crop.winter.regrow", nameTh: "ถั่วลันเตา", nameEn: "Snow Pea", season: "winter", slot: "regrow", tall: true },
  { id: "crop.winter.long", nameTh: "หัวไชเท้าญี่ปุ่น", nameEn: "Giant Daikon", season: "winter", slot: "long", tall: true },
];
