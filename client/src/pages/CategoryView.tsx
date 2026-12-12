import { useEffect, useLayoutEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  getProducts,
  peekProducts,
  subscribeProducts,
} from "../services/productService";
import {
  getCollectionPage,
  getPlatformCards,
  peekCollection,
  peekPlatformCards,
} from "../services/contentService";
import LazyMount from "../components/LazyMount";
import type {
  ICategory,
  ICollectionPage,
  IPlatformCard,
  IProduct,
} from "../types";
import { getSalePrice, isBannerProduct } from "../utils/pricing";
import ProductCard from "../components/ProductCard";
import SoldProductsSection from "../components/SoldProductsSection";
import ShopFilters from "../components/ShopFilters";
import FaqSection from "../components/FaqSection";
import RecentlyViewed from "../components/RecentlyViewed";
import BestSellersSlider from "../components/BestSellersSlider";
import PlatformCarousel from "../components/PlatformCarousel";
import GameCovers from "../components/GameCovers";
import { partitionByAvailability } from "../utils/productAvailability";
import { brandKey } from "../utils/brandMatch";
import { productPlatforms } from "../utils/productPlatforms";
import { platformArtUrl } from "../utils/platformArt";
import {
  comparePlatformCards,
  findPlatformCard,
  platformLabelMatchesCard,
  slugFromName,
} from "../utils/platformCatalog";
import {
  KIND_ROUTES,
  productKind,
  sortProductsByKindPriority,
  type ProductKind,
} from "../utils/productKind";
import {
  categoryLabel,
  findCategoryByRoute,
  productMatchesCategory,
} from "../utils/categoryMatch";
import { getCategories } from "../services/categoryService";
import SeoHead from "../components/SeoHead";
import { breadcrumbGraph, jsonLdGraph } from "../seo/site";
import { useLang } from "../i18n/LanguageContext";

const fallbackCards: Record<
  string,
  { name: string; slug: string; image: string; year?: string }[]
> = {
  playstation: [
    { name: "PlayStation 1", slug: "ps1", image: "/ps1.svg", year: "1995" },
    { name: "PlayStation 2", slug: "ps2", image: "/ps2.svg", year: "2000" },
    { name: "PlayStation 3", slug: "ps3", image: "/ps3.svg", year: "2006" },
    { name: "PlayStation 4", slug: "ps4", image: "/ps4.svg", year: "2013" },
    { name: "PlayStation 5", slug: "ps5", image: "/ps5.svg", year: "2020" },
    {
      name: "PlayStation Portable",
      slug: "psp",
      image: "/psp.svg",
      year: "2005",
    },
    {
      name: "PlayStation Vita",
      slug: "psvita",
      image: "/psvita.svg",
      year: "2012",
    },
  ],
  nintendo: [
    {
      name: "Nintendo DS Lite",
      slug: "dsl",
      image: platformArtUrl("dsl"),
      year: "2006",
    },
    {
      name: "Nintendo DSi",
      slug: "ndsi",
      image: platformArtUrl("ndsi"),
      year: "2008",
    },
    { name: "Nintendo 3DS", slug: "3ds", image: platformArtUrl("3ds"), year: "2011" },
    { name: "Nintendo DS", slug: "nds", image: platformArtUrl("nds"), year: "2004" },
    {
      name: "Game Boy Advance",
      slug: "gba",
      image: platformArtUrl("gba"),
      year: "2001",
    },
    {
      name: "Nintendo Switch",
      slug: "switch",
      image: platformArtUrl("switch"),
      year: "2017",
    },
    { name: "Nintendo NES", slug: "nes", image: platformArtUrl("nes"), year: "1985" },
    {
      name: "Super Nintendo (SNES)",
      slug: "snes",
      image: platformArtUrl("snes"),
      year: "1991",
    },
    { name: "Nintendo 64", slug: "n64", image: platformArtUrl("n64"), year: "1996" },
    {
      name: "Nintendo GameCube",
      slug: "gamecube",
      image: platformArtUrl("gamecube"),
      year: "2001",
    },
    { name: "Nintendo Wii", slug: "wii", image: platformArtUrl("wii"), year: "2006" },
    {
      name: "Nintendo Wii U",
      slug: "wii-u",
      image: platformArtUrl("wii-u"),
      year: "2012",
    },
  ],
  xbox: [
    { name: "Xbox Classic", slug: "xbox", image: "/xbox.svg", year: "2001" },
    { name: "Xbox 360", slug: "xbox360", image: "/xbox360.svg", year: "2005" },
    { name: "Xbox One", slug: "xboxone", image: "/xboxone.svg", year: "2013" },
    { name: "Xbox Series S", slug: "xbox-series-s", image: "/xbox.svg", year: "2020" },
    { name: "Xbox Series X", slug: "xbox-series-x", image: "/xbox.svg", year: "2020" },
  ],
  sega: [{ name: "Sega Genesis", slug: "sega-genesis", image: "/sega.svg" }],
  "chinese consoles": [
    { name: "R36S", slug: "r36s", image: platformArtUrl("r36s"), year: "2023" },
    { name: "M15 Pro", slug: "m15-pro", image: platformArtUrl("m15-pro"), year: "2024" },
    { name: "SUP", slug: "sup", image: platformArtUrl("sup"), year: "2018" },
    { name: "Anbernic", slug: "anbernic", image: platformArtUrl("anbernic") },
    { name: "Miyoo Mini", slug: "miyoo-mini", image: platformArtUrl("miyoo-mini") },
    { name: "Powkiddy", slug: "powkiddy", image: platformArtUrl("powkiddy") },
    { name: "Retroid Pocket", slug: "retroid-pocket", image: platformArtUrl("retroid-pocket") },
  ],
  bundles: [
    {
      name: "Console + Games Bundle",
      slug: "console-games-bundle",
      image: "/bundle.svg",
    },
    { name: "Starter Pack", slug: "starter-pack", image: "/starter.svg" },
    {
      name: "Collector's Bundle",
      slug: "collectors-bundle",
      image: "/collector.svg",
    },
  ],
  "atari & more": [
    { name: "Atari 2600", slug: "atari-2600", image: "/atari.svg" },
    { name: "ColecoVision", slug: "colecovision", image: "/coleco.svg" },
    { name: "TurboGrafx-16", slug: "turbografx-16", image: "/turbografx.svg" },
  ],
};


const bannerColors: Record<string, { start: string; end: string; accent?: string }> = {
  playstation: { start: "#1E3A8A", end: "#1D4ED8", accent: "#1D4ED8" },
  xbox: { start: "#14532D", end: "#15803D", accent: "#15803D" },
  nintendo: { start: "#991B1B", end: "#B91C1C", accent: "#991B1B" },
  sega: { start: "#1E40AF", end: "#1D4ED8", accent: "#1E40AF" },
  "chinese consoles": { start: "#4C1D95", end: "#6D28D9", accent: "#6D28D9" },
  games: { start: "#1F2937", end: "#3B0764", accent: "#6D28D9" },
  accessories: { start: "#1F2937", end: "#3B0764", accent: "#6D28D9" },
  gifts: { start: "#1F2937", end: "#3B0764", accent: "#6D28D9" },
  bundles: { start: "#1F2937", end: "#3B0764", accent: "#6D28D9" },
  "atari & more": { start: "#1F2937", end: "#3B0764", accent: "#6D28D9" },
};

function categoryThemeClass(brand: string) {
  const slug = brand
    .toLowerCase()
    .trim()
    .replace(/&/g, "and")
    .replace(/\s+/g, "-");
  return slug ? ` category-${slug}` : "";
}

const PAGE_SIZE = 8;

function normalize(value?: string) {
  return decodeURIComponent(value || "")
    .toLowerCase()
    .trim();
}

function hayMatchesCard(hay: string, slug: string, name: string) {
  const isOriginalDs = slug === "nds" || name === "nintendo ds";
  const isDsLite = slug === "dsl" || name === "nintendo ds lite";
  const isDsi = slug === "ndsi" || name === "nintendo dsi";
  if (isOriginalDs) {
    return (
      (/\bnintendo ds\b/i.test(hay) || /\bnds\b/i.test(hay)) &&
      !/ds lite|\bdsl\b|ndsi|\bdsi\b|\b3ds\b/.test(hay)
    );
  }
  if (isDsLite) return /ds lite|\bdsl\b/i.test(hay);
  if (isDsi) return /nintendo dsi|\bndsi\b|\bdsi\b/i.test(hay);
  // Slug `xbox` is Xbox Classic (Original Xbox). A bare token match would also
  // hit "Xbox 360" / "Xbox One" / "Xbox Series …" — exclude those generations.
  const isXboxClassic =
    slug === "xbox" ||
    name === "xbox classic" ||
    name === "original xbox";
  if (isXboxClassic) {
    const newerXbox =
      /xbox\s*360|xbox360|xbox\s*one|xboxone|xbox\s*series|xbox-series|xboxseries/i;
    return (
      (/\bxbox classic\b/i.test(hay) ||
        /\boriginal xbox\b/i.test(hay) ||
        /\bxbox\b/i.test(hay)) &&
      !newerXbox.test(hay)
    );
  }
  const isM15 =
    slug === "m15-pro" || slug === "m15pro" || name === "m15 pro";
  if (isM15) return /m15[\s-]*pro|\bm15pro\b|game\s*stick/i.test(hay);
  const isSup = slug === "sup" || name === "sup";
  if (isSup) return /\bsup\b|sup\s*game\s*box|საპ\b/i.test(hay);
  if (name && hay.includes(name)) return true;
  if (slug) {
    const safe = slug.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(^|[^a-z0-9])${safe}([^a-z0-9]|$)`, "i").test(hay);
  }
  return false;
}

function matchesPlatformCard(
  product: IProduct,
  card?: IPlatformCard,
  raw?: string,
) {
  const slug = normalize(card?.slug || raw);
  const name = normalize(card?.name || raw);
  const names = productPlatforms(product);
  if (names.some((item) => platformLabelMatchesCard(item, slug, name))) {
    return true;
  }
  const hay = `${product.title} ${names.join(" ")}`.toLowerCase();
  return hayMatchesCard(hay, slug, name);
}

function artForPlatform(name: string) {
  const want = name.toLowerCase().trim();
  const alias = slugFromName(name);
  for (const list of Object.values(fallbackCards)) {
    const hit = list.find(
      (item) =>
        item.name.toLowerCase() === want ||
        item.slug === want ||
        item.slug === alias,
    );
    if (hit) return hit.image;
  }
  return platformArtUrl(alias || want.replace(/\s+/g, "-"));
}

function cardsFromProducts(
  list: IProduct[],
  brand: string,
  catalog: IPlatformCard[] = [],
): IPlatformCard[] {
  const seenNames = new Set<string>();
  const seenCards = new Set<string>();
  const out: IPlatformCard[] = [];
  for (const product of list) {
    for (const name of productPlatforms(product)) {
      const key = name.toLowerCase();
      if (seenNames.has(key)) continue;
      seenNames.add(key);
      const matched = findPlatformCard(catalog, name);
      if (matched?._id) {
        if (seenCards.has(matched._id)) continue;
        seenCards.add(matched._id);
      }
      out.push({
        _id: matched?._id || name,
        brand: matched?.brand || brand,
        name: matched?.name || name,
        slug: matched?.slug || slugFromName(name) || name,
        imageUrl: matched?.imageUrl || artForPlatform(name),
        year: matched?.year,
        order: matched?.order ?? out.length,
      });
    }
  }
  // /category/games chips start from product platforms, which hid Xbox Classic
  // (no discs tagged Classic/Original Xbox). Keep that brand's catalog cards
  // — including uploaded art — whenever the brand already appears.
  if (brand === "games") {
    const brands = new Set(
      out.map((card) => String(card.brand || "").toLowerCase()).filter(Boolean),
    );
    const seenIds = new Set(out.map((card) => card._id).filter(Boolean));
    const seenKeys = new Set(
      out.map(
        (card) =>
          `${String(card.brand || "").toLowerCase()}::${String(card.slug || "").toLowerCase()}`,
      ),
    );
    for (const card of catalog) {
      const cardBrand = String(card.brand || "").toLowerCase();
      if (!cardBrand || !brands.has(cardBrand)) continue;
      if (card._id && seenIds.has(card._id)) continue;
      const key = `${cardBrand}::${String(card.slug || "").toLowerCase()}`;
      if (seenKeys.has(key)) continue;
      if (card._id) seenIds.add(card._id);
      seenKeys.add(key);
      out.push(card);
    }
  }
  return out;
}

function samePlatformBrand(cardBrand: string, routeBrand: string) {
  const card = brandKey(cardBrand);
  const route = brandKey(routeBrand);
  if (!card || !route) return false;
  if (card === route) return true;
  // Admin cards store "atari"; legacy category URLs may be "atari & more".
  const normalize = (value: string) =>
    value.replace(/\s*&\s*more$/, "").trim();
  return normalize(card) === normalize(route);
}

function catalogForRoute(platformCards: IPlatformCard[], brand: string) {
  // Accessories/games chips are built from product platforms across brands —
  // keep the full Platform Card catalog so uploaded console art can resolve.
  if (KIND_ROUTES[brand]) return platformCards;
  return platformCards.filter((card) => samePlatformBrand(card.brand, brand));
}

function matchesSub(
  product: IProduct,
  sub?: string,
  cards: IPlatformCard[] = [],
) {
  if (!sub) return true;
  const s = normalize(sub);
  const card = cards.find(
    (c) => normalize(c.slug) === s || normalize(c.name) === s,
  );
  return matchesPlatformCard(product, card, s);
}

export default function CategoryView() {
  const { platform, sub } = useParams<{ platform: string; sub?: string }>();
  const navigate = useNavigate();
  const brand = brandKey(platform);
  const { lang } = useLang();

  const [products, setProducts] = useState<IProduct[]>([]);
  const [cards, setCards] = useState<IPlatformCard[]>([]);
  const [categories, setCategories] = useState<ICategory[]>([]);
  const [collection, setCollection] = useState<ICollectionPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [priceMin, setPriceMin] = useState(0);
  const [priceMax, setPriceMax] = useState(2000);
  const [selectedPlatforms, setSelectedPlatforms] = useState<string[]>([]);
  const [selectedGenres, setSelectedGenres] = useState<string[]>([]);
  const [selectedBrands, setSelectedBrands] = useState<string[]>([]);
  const [selectedKinds, setSelectedKinds] = useState<ProductKind[]>([]);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const kindRoute = KIND_ROUTES[brand];

  useLayoutEffect(() => {
    setVisibleCount(PAGE_SIZE);
    setSelectedKinds([]);
    setSelectedPlatforms([]);
    setSelectedGenres([]);
    setSelectedBrands([]);

    const cachedProducts = peekProducts();
    const cachedCards = peekPlatformCards();
    const cachedPage = peekCollection(brand);
    if (cachedProducts) {
      setProducts(cachedProducts);
      setCards(catalogForRoute(cachedCards || [], brand));
      setLoading(false);
    } else {
      setLoading(true);
      setCards([]);
    }
    setCollection(cachedPage === undefined ? null : cachedPage);
  }, [brand]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      getProducts(),
      getPlatformCards().catch(() => [] as IPlatformCard[]),
      getCollectionPage(brand).catch(() => null),
      getCategories().catch(() => [] as ICategory[]),
    ])
      .then(([data, platformCards, page, cats]) => {
        if (cancelled) return;
        setProducts(data);
        setCards(catalogForRoute(platformCards, brand));
        setCollection(page);
        setCategories(cats);
      })
      .catch((err) => console.error("Error fetching products:", err))
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    const unsub = subscribeProducts((list) => {
      if (!cancelled) setProducts(list);
    });

    return () => {
      cancelled = true;
      unsub();
    };
  }, [brand]);

  const catalogProducts = products.filter((p) => !isBannerProduct(p));
  const brandProducts = catalogProducts.filter((p) =>
    productMatchesCategory(p, platform, categories),
  );

  const currentCards: IPlatformCard[] = useMemo(() => {
    const list = kindRoute
      ? cardsFromProducts(brandProducts, brand, cards)
      : cards.length
        ? [...cards]
        : (fallbackCards[brand] || []).map((item, index) => ({
            _id: item.slug,
            brand,
            name: item.name,
            slug: item.slug,
            imageUrl: item.image,
            year: item.year,
            order: index,
          }));
    return list.sort(comparePlatformCards);
  }, [brand, brandProducts, cards, kindRoute]);

  const genres = useMemo(() => {
    const set = new Set<string>();
    brandProducts.forEach((p) => {
      if (p.genre) set.add(p.genre);
    });
    return Array.from(set);
  }, [brandProducts]);

  const brands = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of brandProducts) {
      const name = String(p.category || "").trim();
      if (!name) continue;
      counts.set(name, (counts.get(name) || 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [brandProducts]);

  const priceBounds = useMemo(() => {
    const vals = brandProducts.map((p) => getSalePrice(p).final);
    const hi = vals.length ? Math.max(...vals) : 2000;
    return { min: 0, max: Math.max(50, hi) };
  }, [brandProducts]);

  useEffect(() => {
    setPriceMin(priceBounds.min);
    setPriceMax(priceBounds.max);
  }, [brand, priceBounds.min, priceBounds.max]);

  const filteredProducts = brandProducts.filter((p) => {
    if (!matchesSub(p, sub, currentCards)) return false;
    const price = getSalePrice(p).final;
    if (price < priceMin || price > priceMax) return false;
    if (selectedBrands.length && !selectedBrands.includes(p.category)) {
      return false;
    }
    if (selectedPlatforms.length) {
      const hit = selectedPlatforms.some((item) => {
        const card = currentCards.find(
          (c) =>
            normalize(c.name) === normalize(item) ||
            normalize(c.slug) === normalize(item),
        );
        return matchesPlatformCard(p, card, item);
      });
      if (!hit) return false;
    }
    if (selectedGenres.length && !selectedGenres.includes(p.genre || "")) {
      return false;
    }
    if (
      !kindRoute &&
      selectedKinds.length &&
      !selectedKinds.includes(productKind(p))
    ) {
      return false;
    }
    return true;
  });

  // Brand pages mix kinds — consoles, then accessories, then discs.
  // Dedicated /category/games|/accessories keep API/filter order via kindRoute.
  const orderedProducts = kindRoute
    ? filteredProducts
    : sortProductsByKindPriority(filteredProducts);

  const { active: activeProducts, sold: soldProducts } =
    partitionByAvailability(orderedProducts);
  const visible = activeProducts.slice(0, visibleCount);
  const bannerTone =
    bannerColors[brand] ||
    ({
      start: collection?.bannerColor || "#1F2937",
      end: "#3B0764",
      accent: "#6D28D9",
    } as const);
  const routeCategory = findCategoryByRoute(categories, platform);
  const categoryTitle = routeCategory
    ? categoryLabel(routeCategory, lang)
    : kindRoute
      ? kindRoute === "accessory"
        ? "აქსესუარები"
        : "დისკები"
      : decodeURIComponent(platform || "Nintendo");
  const subCard = currentCards.find(
    (card) =>
      normalize(card.slug) === normalize(sub) ||
      normalize(card.name) === normalize(sub),
  );
  const subLabel = subCard?.name || (sub ? decodeURIComponent(sub) : "");
  const seoTitle = subLabel ? `${categoryTitle} — ${subLabel}` : categoryTitle;
  // Prefer seeded category slug casing (/category/PlayStation, not playstation).
  const canonicalBrand = routeCategory?.slug || platform || "Nintendo";
  const brandSegment = encodeURIComponent(canonicalBrand);
  const seoPath = subCard
    ? `/category/${brandSegment}/${encodeURIComponent(subCard.slug)}`
    : `/category/${brandSegment}`;
  const seoDescription = `${seoTitle} — მეორადი რეტრო კონსოლები და თამაშები RetroBit-ზე. მიწოდება საქართველოში.`;
  const seoCrumbs = [
    { name: "მთავარი", path: "/" },
    {
      name: categoryTitle,
      path: `/category/${brandSegment}`,
    },
  ];
  if (subLabel) seoCrumbs.push({ name: subLabel, path: seoPath });

  useEffect(() => {
    if (!routeCategory?.slug || !platform) return;
    if (platform === routeCategory.slug) return;
    if (brandKey(platform) !== brandKey(routeCategory.slug)) return;
    const next = subCard
      ? `/category/${encodeURIComponent(routeCategory.slug)}/${encodeURIComponent(subCard.slug)}`
      : sub
        ? `/category/${encodeURIComponent(routeCategory.slug)}/${encodeURIComponent(sub)}`
        : `/category/${encodeURIComponent(routeCategory.slug)}`;
    navigate(next, { replace: true });
  }, [routeCategory?.slug, platform, sub, subCard, navigate]);

  const toggleValue = (
    list: string[],
    value: string,
    setter: (v: string[]) => void,
  ) => {
    setter(
      list.includes(value) ? list.filter((x) => x !== value) : [...list, value],
    );
    setVisibleCount(PAGE_SIZE);
  };

  const toggleKind = (kind: ProductKind) => {
    setSelectedKinds((prev) =>
      prev.includes(kind) ? prev.filter((item) => item !== kind) : [...prev, kind],
    );
    setVisibleCount(PAGE_SIZE);
  };

  const bumpPrice = (min: number, max: number) => {
    setPriceMin(min);
    setPriceMax(max);
    setVisibleCount(PAGE_SIZE);
  };

  const canClear =
    selectedBrands.length > 0 ||
    selectedPlatforms.length > 0 ||
    selectedGenres.length > 0 ||
    selectedKinds.length > 0 ||
    priceMin !== priceBounds.min ||
    priceMax !== priceBounds.max;

  const clearFilters = () => {
    setSelectedBrands([]);
    setSelectedPlatforms([]);
    setSelectedGenres([]);
    setSelectedKinds([]);
    setPriceMin(priceBounds.min);
    setPriceMax(priceBounds.max);
    setVisibleCount(PAGE_SIZE);
  };

  const titleColor = "var(--text-h)";

  return (
    <div
      className={`shop-page${categoryThemeClass(brand)}`}
      style={{
        minHeight: "100vh",
        color: "var(--text)",
        paddingBottom: "28px",
        ["--banner-start" as string]: bannerTone.start,
        ["--banner-end" as string]: bannerTone.end,
        ["--banner-accent" as string]: bannerTone.accent || "#6D28D9",
      }}
    >
      <SeoHead
        title={seoTitle}
        description={seoDescription}
        path={seoPath}
        jsonLd={jsonLdGraph([breadcrumbGraph(seoCrumbs)])}
      />
      <div className="collection-banner">
        {currentCards.length > 0 && (
          <PlatformCarousel
            cards={currentCards}
            brandPath={platform || ""}
            activeSub={sub}
          />
        )}
      </div>

      <div className="shop-title-row">
        <h1 className="collection-title" style={{ color: titleColor }}>
          {seoTitle}
        </h1>
      </div>
      {collection?.subtitle && (
        <p style={{ textAlign: "center", marginBottom: 10 }}>
          {collection.subtitle}
        </p>
      )}

      {brand.includes("atari") && <GameCovers mode="play" />}

      <div className="shop-layout" style={{ marginTop: "12px" }}>
        <ShopFilters
          priceMin={priceMin}
          priceMax={priceMax}
          boundMin={priceBounds.min}
          boundMax={priceBounds.max}
          onPriceMin={(n) => bumpPrice(n, priceMax)}
          onPriceMax={(n) => bumpPrice(priceMin, n)}
          brands={brands}
          selectedBrands={selectedBrands}
          onToggleBrand={(name) =>
            toggleValue(selectedBrands, name, setSelectedBrands)
          }
          platforms={currentCards}
          selectedPlatforms={selectedPlatforms}
          onTogglePlatform={(name) =>
            toggleValue(selectedPlatforms, name, setSelectedPlatforms)
          }
          showKind={!kindRoute}
          selectedKinds={selectedKinds}
          onToggleKind={toggleKind}
          genres={genres}
          selectedGenres={selectedGenres}
          onToggleGenre={(name) =>
            toggleValue(selectedGenres, name, setSelectedGenres)
          }
          onClear={clearFilters}
          canClear={canClear}
        />

        <div style={{ flex: 1, padding: "0 8px", minWidth: 0, background: "var(--surface)" }}>
          <p style={{ marginBottom: 12, color: "var(--text)", fontSize: "0.95rem" }}>
            ნაპოვნია {activeProducts.length} პროდუქტი
            {soldProducts.length > 0
              ? ` · გაყიდული ${soldProducts.length}`
              : ""}
          </p>

          {loading ? (
            <p style={{ textAlign: "center", padding: 24, color: "var(--text)" }}>
              იტვირთება...
            </p>
          ) : activeProducts.length === 0 && soldProducts.length === 0 ? (
            <div className="shop-empty-state" style={{ padding: "24px 16px" }}>
              <p style={{ margin: 0 }}>ამ კატეგორიაში პროდუქტები ჯერ არ მოიძებნა.</p>
            </div>
          ) : (
            <>
              {activeProducts.length > 0 && (
                <>
                  <div className="arcade-grid">
                    {visible.map((product) => (
                      <ProductCard key={product._id} product={product} />
                    ))}
                  </div>
                  {visibleCount < activeProducts.length && (
                    <div style={{ textAlign: "center", marginTop: 18 }}>
                      <button
                        className="load-more-btn"
                        onClick={() => setVisibleCount((n) => n + PAGE_SIZE)}
                        style={{
                          background: "transparent",
                          color: "#2563eb",
                          border: "2px solid #2563eb",
                          padding: "8px 22px",
                          borderRadius: 24,
                          fontWeight: 800,
                          cursor: "pointer",
                          fontSize: "0.95rem",
                        }}
                      >
                        მეტის ნახვა
                      </button>
                    </div>
                  )}
                </>
              )}
              <SoldProductsSection products={soldProducts} />
            </>
          )}

          {collection?.description && (
            <div style={{ marginTop: 28, maxWidth: 800 }}>
              <h2 style={{ color: "var(--text-h)", textTransform: "none", fontSize: "var(--fs-section)" }}>
                {collection.title} — კონსოლები და თამაშები
              </h2>
              <p style={{ lineHeight: 1.5, fontSize: "0.95rem" }}>{collection.description}</p>
            </div>
          )}
        </div>
      </div>

      <LazyMount>
        {brandProducts.some((p) => p.isBestSeller) && (
          <BestSellersSlider
            products={brandProducts}
            loading={loading}
            searchQuery=""
            selectedCategory=""
            mode="bestsellers"
            seeAllTo={null}
          />
        )}
        <FaqSection />
        <RecentlyViewed />
      </LazyMount>
    </div>
  );
}
