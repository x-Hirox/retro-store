export type CategorySeed = {
  name: string;
  nameEn: string;
  /** Exact storefront URL segment — keep casing for /category/Nintendo etc. */
  slug: string;
  order: number;
  showInHeader: boolean;
  isGift?: boolean;
};

/**
 * Seeded nav/catalog categories. Slugs match current Header / CategoryView /
 * Gifts routes so existing bookmarks and product.category strings keep working.
 */
export const CATEGORY_SEED: CategorySeed[] = [
  {
    name: "Nintendo",
    nameEn: "Nintendo",
    slug: "Nintendo",
    order: 0,
    showInHeader: true,
  },
  {
    name: "PlayStation",
    nameEn: "PlayStation",
    slug: "PlayStation",
    order: 1,
    showInHeader: true,
  },
  {
    name: "Xbox",
    nameEn: "Xbox",
    slug: "Xbox",
    order: 2,
    showInHeader: true,
  },
  {
    name: "Sega",
    nameEn: "Sega",
    slug: "Sega",
    order: 3,
    showInHeader: true,
  },
  {
    name: "ჩინური კონსოლები",
    nameEn: "Chinese Consoles",
    slug: "Chinese Consoles",
    order: 4,
    showInHeader: true,
  },
  {
    name: "დისკები",
    nameEn: "Games",
    slug: "games",
    order: 5,
    showInHeader: true,
  },
  {
    name: "აქსესუარები",
    nameEn: "Accessories",
    slug: "accessories",
    order: 6,
    showInHeader: true,
  },
  {
    name: "საჩუქრები",
    nameEn: "Gifts",
    slug: "gifts",
    order: 7,
    showInHeader: true,
    isGift: true,
  },
];

export function isGiftCategory(cat: {
  isGift?: boolean;
  slug?: string;
  name?: string;
}) {
  if (cat.isGift) return true;
  const slug = String(cat.slug || "")
    .trim()
    .toLowerCase();
  const name = String(cat.name || "")
    .trim()
    .toLowerCase();
  return (
    slug === "gifts" ||
    slug === "საჩუქრები" ||
    name === "საჩუქრები" ||
    name === "gifts"
  );
}
