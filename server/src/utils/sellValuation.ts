import SellValuation from "../models/SellValuation.js";
import { clampText } from "./security.js";

export const PSP_VITA_GROUP = "psp-vita";

export const SELL_VALUATION_SEED = {
  creditBonus: 1.1,
  consoles: [
    { id: "ps1", label: "PlayStation 1", min: 70, max: 140, groupKey: "", order: 0 },
    { id: "ps2", label: "PlayStation 2", min: 80, max: 160, groupKey: "", order: 1 },
    { id: "ps3", label: "PlayStation 3", min: 90, max: 180, groupKey: "", order: 2 },
    { id: "ps4", label: "PlayStation 4", min: 140, max: 260, groupKey: "", order: 3 },
    { id: "psp", label: "PSP", min: 50, max: 110, groupKey: PSP_VITA_GROUP, order: 4 },
    { id: "vita", label: "PS Vita", min: 55, max: 120, groupKey: PSP_VITA_GROUP, order: 5 },
    { id: "xbox360", label: "Xbox 360", min: 70, max: 140, groupKey: "", order: 6 },
    { id: "n64", label: "Nintendo 64", min: 90, max: 170, groupKey: "", order: 7 },
    { id: "snes", label: "SNES / NES", min: 100, max: 200, groupKey: "", order: 8 },
    { id: "gb", label: "Game Boy / GBA", min: 40, max: 90, groupKey: "", order: 9 },
    { id: "switch", label: "Switch", min: 180, max: 320, groupKey: "", order: 10 },
  ],
  conditions: [
    { id: "mint", label: "თითქმის ახალი", multiplier: 1.12, order: 0 },
    { id: "used", label: "კარგი მეორადი", multiplier: 1, order: 1 },
    { id: "fair", label: "საშუალო / ნაკაწრები", multiplier: 0.78, order: 2 },
    { id: "broken", label: "გაუმართავი", multiplier: 0.38, order: 3 },
  ],
  kits: [
    { id: "solo", label: "მხოლოდ კონსოლი", multiplier: 1, order: 0 },
    { id: "pad", label: "კონსოლი + 1 ჯოი", multiplier: 1.1, order: 1 },
    { id: "full", label: "სრული კომპლექტი", multiplier: 1.22, order: 2 },
  ],
};

function slugId(raw: unknown, fallback: string) {
  const slug = String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return slug || fallback;
}

function money(value: unknown, fallback: number) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(20000, Math.round(n)));
}

function multiplier(value: unknown, fallback: number) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0.05, Math.min(3, Math.round(n * 100) / 100));
}

function uniqueId(used: Set<string>, raw: unknown, fallback: string) {
  let id = slugId(raw, fallback);
  let n = 2;
  while (used.has(id)) {
    id = `${slugId(raw, fallback)}-${n}`;
    n += 1;
  }
  used.add(id);
  return id;
}

export function sanitizeSellValuation(raw: unknown) {
  const body = (raw || {}) as Record<string, unknown>;
  const usedConsole = new Set<string>();
  const consoles: {
    id: string;
    label: string;
    min: number;
    max: number;
    groupKey: string;
    order: number;
  }[] = [];
  for (const row of (Array.isArray(body.consoles) ? body.consoles : []).slice(
    0,
    80,
  )) {
    const item = (row || {}) as Record<string, unknown>;
    const label = clampText(item.label, 80);
    if (!label) continue;
    const groupKey = clampText(item.groupKey, 40).toLowerCase();
    const min = money(item.min, 0);
    const max = Math.max(min, money(item.max, min));
    consoles.push({
      id: uniqueId(usedConsole, item.id || label, `console-${consoles.length + 1}`),
      label,
      min,
      max,
      groupKey,
      order: consoles.length,
    });
  }

  const usedCond = new Set<string>();
  const conditions: {
    id: string;
    label: string;
    multiplier: number;
    order: number;
  }[] = [];
  for (const row of (Array.isArray(body.conditions) ? body.conditions : []).slice(
    0,
    12,
  )) {
    const item = (row || {}) as Record<string, unknown>;
    const label = clampText(item.label, 80);
    if (!label) continue;
    conditions.push({
      id: uniqueId(usedCond, item.id || label, `cond-${conditions.length + 1}`),
      label,
      multiplier: multiplier(item.multiplier, 1),
      order: conditions.length,
    });
  }

  const usedKit = new Set<string>();
  const kits: {
    id: string;
    label: string;
    multiplier: number;
    order: number;
  }[] = [];
  for (const row of (Array.isArray(body.kits) ? body.kits : []).slice(0, 12)) {
    const item = (row || {}) as Record<string, unknown>;
    const label = clampText(item.label, 80);
    if (!label) continue;
    kits.push({
      id: uniqueId(usedKit, item.id || label, `kit-${kits.length + 1}`),
      label,
      multiplier: multiplier(item.multiplier, 1),
      order: kits.length,
    });
  }

  const creditBonus = multiplier(body.creditBonus, 1.1);

  return {
    consoles,
    conditions:
      conditions.length > 0 ? conditions : SELL_VALUATION_SEED.conditions,
    kits: kits.length > 0 ? kits : SELL_VALUATION_SEED.kits,
    creditBonus,
  };
}

export async function ensureSellValuation() {
  let doc = await SellValuation.findOne();
  if (!doc) {
    doc = await SellValuation.create(SELL_VALUATION_SEED);
  } else if (!doc.consoles?.length) {
    doc.consoles = SELL_VALUATION_SEED.consoles;
    doc.conditions = SELL_VALUATION_SEED.conditions;
    doc.kits = SELL_VALUATION_SEED.kits;
    doc.creditBonus = SELL_VALUATION_SEED.creditBonus;
    await doc.save();
  } else if (Number(doc.creditBonus) === 1.2) {
    doc.creditBonus = 1.1;
    await doc.save();
  }
  return doc;
}

export function publicSellValuation(doc: {
  consoles?: unknown;
  conditions?: unknown;
  kits?: unknown;
  creditBonus?: unknown;
}) {
  return {
    consoles: doc.consoles || [],
    conditions: doc.conditions || [],
    kits: doc.kits || [],
    creditBonus: Number(doc.creditBonus) || 1.1,
  };
}
