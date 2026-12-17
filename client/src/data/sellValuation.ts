export const PSP_VITA_GROUP = "psp-vita";

export const SELL_CONSOLE_GROUPS: { key: string; label: string }[] = [
  { key: PSP_VITA_GROUP, label: "PSP / PS Vita" },
];

export type SellValuationConsole = {
  id: string;
  label: string;
  min: number;
  max: number;
  groupKey?: string;
  order?: number;
};

export type SellValuationFactor = {
  id: string;
  label: string;
  multiplier: number;
  order?: number;
};

export type SellValuationConfig = {
  consoles: SellValuationConsole[];
  conditions: SellValuationFactor[];
  kits: SellValuationFactor[];
  creditBonus: number;
};

export const SELL_VALUATION_FALLBACK: SellValuationConfig = {
  creditBonus: 1.2,
  consoles: [
    { id: "ps1", label: "PlayStation 1", min: 70, max: 140, groupKey: "" },
    { id: "ps2", label: "PlayStation 2", min: 80, max: 160, groupKey: "" },
    { id: "ps3", label: "PlayStation 3", min: 90, max: 180, groupKey: "" },
    { id: "ps4", label: "PlayStation 4", min: 140, max: 260, groupKey: "" },
    { id: "psp", label: "PSP", min: 50, max: 110, groupKey: PSP_VITA_GROUP },
    { id: "vita", label: "PS Vita", min: 55, max: 120, groupKey: PSP_VITA_GROUP },
    { id: "xbox360", label: "Xbox 360", min: 70, max: 140, groupKey: "" },
    { id: "n64", label: "Nintendo 64", min: 90, max: 170, groupKey: "" },
    { id: "snes", label: "SNES / NES", min: 100, max: 200, groupKey: "" },
    { id: "gb", label: "Game Boy / GBA", min: 40, max: 90, groupKey: "" },
    { id: "switch", label: "Switch", min: 180, max: 320, groupKey: "" },
  ],
  conditions: [
    { id: "mint", label: "თითქმის ახალი", multiplier: 1.12 },
    { id: "used", label: "კარგი მეორადი", multiplier: 1 },
    { id: "fair", label: "საშუალო / ნაკაწრები", multiplier: 0.78 },
    { id: "broken", label: "გაუმართავი", multiplier: 0.38 },
  ],
  kits: [
    { id: "solo", label: "მხოლოდ კონსოლი", multiplier: 1 },
    { id: "pad", label: "კონსოლი + 1 ჯოი", multiplier: 1.1 },
    { id: "full", label: "სრული კომპლექტი", multiplier: 1.22 },
  ],
};

export function groupLabel(groupKey: string, fallback: string) {
  return (
    SELL_CONSOLE_GROUPS.find((row) => row.key === groupKey)?.label || fallback
  );
}

/** One calculator option per groupKey (PSP + Vita share a row). */
export function groupedSellConsoles(
  consoles: SellValuationConsole[],
): SellValuationConsole[] {
  const order: string[] = [];
  const map = new Map<string, SellValuationConsole>();
  for (const row of consoles) {
    const key = String(row.groupKey || row.id || "").trim() || row.id;
    const existing = map.get(key);
    if (!existing) {
      map.set(key, {
        id: key,
        label: groupLabel(key, row.label),
        min: row.min,
        max: row.max,
        groupKey: row.groupKey || "",
      });
      order.push(key);
      continue;
    }
    existing.min = Math.min(existing.min, row.min);
    existing.max = Math.max(existing.max, row.max);
    if (!row.groupKey) continue;
    const canonical = groupLabel(key, "");
    if (canonical) {
      existing.label = canonical;
      continue;
    }
    const parts = existing.label.split(" / ").map((part) => part.trim());
    if (!parts.includes(row.label.trim())) {
      existing.label = `${existing.label} / ${row.label}`;
    }
  }
  return order.map((key) => map.get(key)!);
}

export function estimateSellRange(
  config: SellValuationConfig,
  consoleId: string,
  conditionId: string,
  kitId: string,
) {
  const consoles = groupedSellConsoles(config.consoles);
  const consoleRow =
    consoles.find((row) => row.id === consoleId) || consoles[0];
  const condition =
    config.conditions.find((row) => row.id === conditionId)?.multiplier ?? 1;
  const kit = config.kits.find((row) => row.id === kitId)?.multiplier ?? 1;
  const bonus = Number(config.creditBonus) > 0 ? Number(config.creditBonus) : 1.2;
  const cashMin = Math.round((consoleRow?.min ?? 0) * condition * kit);
  const cashMax = Math.round((consoleRow?.max ?? 0) * condition * kit);
  return {
    cashMin,
    cashMax,
    credMin: Math.round(cashMin * bonus),
    credMax: Math.round(cashMax * bonus),
    creditPct: Math.round((bonus - 1) * 100),
  };
}

export function suggestGroupKey(label: string) {
  if (/\bpsp\b/i.test(label) || /\bvita\b/i.test(label)) return PSP_VITA_GROUP;
  return "";
}
