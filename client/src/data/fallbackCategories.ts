import type { ICategory } from "../types";

/** Hard-coded header strip when GET /api/categories is empty or fails. */
export const FALLBACK_HEADER_CATEGORIES: ICategory[] = [
  {
    _id: "fallback-nintendo",
    name: "Nintendo",
    nameEn: "Nintendo",
    slug: "Nintendo",
    order: 0,
    showInHeader: true,
  },
  {
    _id: "fallback-playstation",
    name: "PlayStation",
    nameEn: "PlayStation",
    slug: "PlayStation",
    order: 1,
    showInHeader: true,
  },
  {
    _id: "fallback-xbox",
    name: "Xbox",
    nameEn: "Xbox",
    slug: "Xbox",
    order: 2,
    showInHeader: true,
  },
  {
    _id: "fallback-sega",
    name: "Sega",
    nameEn: "Sega",
    slug: "Sega",
    order: 3,
    showInHeader: true,
  },
  {
    _id: "fallback-chinese",
    name: "ჩინური კონსოლები",
    nameEn: "Chinese Consoles",
    slug: "Chinese Consoles",
    order: 4,
    showInHeader: true,
  },
  {
    _id: "fallback-games",
    name: "დისკები",
    nameEn: "Games",
    slug: "games",
    order: 5,
    showInHeader: true,
  },
  {
    _id: "fallback-accessories",
    name: "აქსესუარები",
    nameEn: "Accessories",
    slug: "accessories",
    order: 6,
    showInHeader: true,
  },
  {
    _id: "fallback-gifts",
    name: "საჩუქრები",
    nameEn: "Gifts",
    slug: "gifts",
    order: 7,
    showInHeader: true,
    isGift: true,
  },
];

/** Legacy brand flyout seed (platform cards overlay when API returns them). */
export const FALLBACK_BRAND_NAV = [
  { name: "All", sub: [] as string[] },
  {
    name: "Nintendo",
    sub: [
      "Nintendo DS Lite",
      "Nintendo DSi",
      "Nintendo 3DS",
      "Nintendo DS",
      "Game Boy Advance",
      "Nintendo Switch",
      "Nintendo NES - 1985",
      "Super Nintendo - 1991",
      "Nintendo 64 - 1996",
    ],
  },
  {
    name: "PlayStation",
    sub: [
      "PlayStation 1",
      "PlayStation 2",
      "PlayStation 3",
      "PlayStation 4",
      "PlayStation 5",
      "PlayStation Portable",
      "PlayStation Vita",
    ],
  },
  {
    name: "Xbox",
    sub: [
      "Original Xbox",
      "Xbox 360",
      "Xbox One",
      "Xbox Series S",
      "Xbox Series X",
    ],
  },
  {
    name: "Sega",
    sub: ["Master System", "Sega Genesis", "Sega Saturn", "Sega Dreamcast"],
  },
  {
    name: "Chinese Consoles",
    sub: [
      "R36S",
      "M15 Pro",
      "SUP",
      "Anbernic",
      "Miyoo Mini",
      "PowKiddy",
      "Retroid Pocket",
    ],
  },
];
