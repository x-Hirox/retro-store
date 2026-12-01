import type { IArcadeGame } from "../types";

export const ARCADE_PLATFORMS = [
  "HTML5",
  "NES",
  "SNES",
  "MD",
  "GBA",
  "Other",
] as const;

export type ArcadePlatform = (typeof ARCADE_PLATFORMS)[number] | string;

/** Client shape used by /play UI (maps from API docs). */
export type ArcadeGame = {
  id: string;
  title: string;
  platform: string;
  playUrl?: string;
  coverUrl?: string;
  poster: string;
  author: string;
  sourceUrl?: string;
  license?: string;
  hint?: string;
  desc: { ka: string; en: string };
  enabled?: boolean;
};

const DEFAULT_POSTER =
  "linear-gradient(165deg, #1e293b 0%, #0b1220 70%)";

/** Fallback if API is down — same legal homebrew / HTML5 titles as DB seed. */
export const ARCADE_GAMES_FALLBACK: ArcadeGame[] = [
  {
    id: "super-boss-gaiden",
    title: "Super Boss Gaiden",
    platform: "SNES",
    playUrl:
      "/arcade/embed.html?core=snes&rom=%2Farcade%2Froms%2Fsuper-boss-gaiden.sfc&name=Super%20Boss%20Gaiden",
    coverUrl: "/arcade/covers/super-boss-gaiden.jpg",
    poster: "linear-gradient(165deg, #ff007f 0%, #1a0533 55%, #050508 100%)",
    author: "ChronoMoogle & Dieter von Laser",
    sourceUrl: "https://superbossgaiden.superfamicom.org/",
    license: "Homebrew",
    hint: "ისრები · Z/X",
    desc: {
      ka: "SNES homebrew ბოს-რაში — სწრაფი არკადა, ნეონური პიქსელი, იურიდიულად სუფთა ROM.",
      en: "SNES homebrew boss-rush — fast arcade action and a fully legal ROM.",
    },
    enabled: true,
  },
  {
    id: "starburst",
    title: "STARBURST",
    platform: "HTML5",
    playUrl:
      "https://html-classic.itch.zone/html/20045735-2385635/index.html?v=1794672019",
    coverUrl: "/arcade/covers/starburst.png",
    poster: "linear-gradient(165deg, #7c3aed 0%, #0b1220 70%)",
    author: "Kiril Petrovski",
    sourceUrl: "https://kirilp.itch.io/starburst",
    license: "MIT · CC BY 4.0",
    hint: "WASD / ისრები · სროლა · თაჩი",
    desc: {
      ka: "თანამედროვე ნეონური bullet hell — ბოსები, აპგრეიდები, Phaser-ზე აწყობილი პიქსელ-არტი.",
      en: "A modern neon bullet hell — bosses, upgrades and authored pixel art in Phaser.",
    },
    enabled: true,
  },
];

export function slugFromTitle(title: string) {
  return String(title || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export function mapArcadeDoc(doc: IArcadeGame): ArcadeGame {
  const ka = String(doc.description || "").trim();
  const en = String(doc.descriptionEn || "").trim() || ka;
  return {
    id: doc.slug || doc._id,
    title: doc.title,
    platform: doc.platform || "Other",
    playUrl: doc.playUrl || undefined,
    coverUrl: doc.coverUrl || undefined,
    poster: doc.poster || DEFAULT_POSTER,
    author: doc.author || "",
    sourceUrl: doc.sourceUrl || undefined,
    license: doc.license || undefined,
    hint: doc.hint || undefined,
    desc: { ka, en },
    enabled: doc.enabled !== false,
  };
}
