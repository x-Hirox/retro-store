export type NavSeed = {
  key: string;
  labelKa: string;
  labelEn: string;
  href: string;
  order: number;
  visible: boolean;
  flyoutBrand?: string;
  children?: { name: string; slug: string }[];
  linkClass?: string;
};

/**
 * Seeded top category strip — matches the previous hard-coded Header
 * (ყველა + brands + kind routes + გაყიდე კონსოლი).
 */
export const HEADER_NAV_SEED: NavSeed[] = [
  {
    key: "All",
    labelKa: "ყველა",
    labelEn: "All",
    href: "/",
    order: 0,
    visible: true,
  },
  {
    key: "Nintendo",
    labelKa: "Nintendo",
    labelEn: "Nintendo",
    href: "/category/Nintendo",
    order: 1,
    visible: true,
    flyoutBrand: "Nintendo",
  },
  {
    key: "PlayStation",
    labelKa: "PlayStation",
    labelEn: "PlayStation",
    href: "/category/PlayStation",
    order: 2,
    visible: true,
    flyoutBrand: "PlayStation",
  },
  {
    key: "Xbox",
    labelKa: "Xbox",
    labelEn: "Xbox",
    href: "/category/Xbox",
    order: 3,
    visible: true,
    flyoutBrand: "Xbox",
  },
  {
    key: "Sega",
    labelKa: "Sega",
    labelEn: "Sega",
    href: "/category/Sega",
    order: 4,
    visible: true,
    flyoutBrand: "Sega",
  },
  {
    key: "Chinese Consoles",
    labelKa: "ჩინური კონსოლები",
    labelEn: "Chinese Consoles",
    href: "/category/Chinese Consoles",
    order: 5,
    visible: true,
    flyoutBrand: "Chinese Consoles",
  },
  {
    key: "games",
    labelKa: "დისკები",
    labelEn: "Games",
    href: "/category/games",
    order: 6,
    visible: true,
  },
  {
    key: "accessories",
    labelKa: "აქსესუარები",
    labelEn: "Accessories",
    href: "/category/accessories",
    order: 7,
    visible: true,
  },
  {
    key: "gifts",
    labelKa: "საჩუქრები",
    labelEn: "Gifts",
    href: "/gifts",
    order: 8,
    visible: true,
    linkClass: "gifts-nav-link",
  },
  {
    key: "sell",
    labelKa: "გაყიდე კონსოლი",
    labelEn: "Sell console",
    href: "/sell",
    order: 9,
    visible: true,
    linkClass: "sell-nav-link",
  },
];
