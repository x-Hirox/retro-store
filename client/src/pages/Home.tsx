import { useEffect, useMemo, useState } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { getProducts, subscribeProducts } from "../services/productService";
import { getCategories } from "../services/categoryService";
import type { ICategory, IProduct } from "../types";

// კომპონენტები
import HeroBanner from "../components/HeroBanner";
import RetroStage from "../components/RetroStage";
import BestSellersSlider from "../components/BestSellersSlider";
import BrandsSection from "../components/BrandsSection";
import RecentlyViewed from "../components/RecentlyViewed";
import SoldProductsSection from "../components/SoldProductsSection";
import LazyMount from "../components/LazyMount";
import SeoHead from "../components/SeoHead";
import {
  DEFAULT_DESCRIPTION,
  DEFAULT_TITLE,
  jsonLdGraph,
} from "../seo/site";
import { isBannerProduct } from "../utils/pricing";
import { partitionByAvailability } from "../utils/productAvailability";
import {
  HOME_ROW_MIN,
  accessoriesPool,
  chineseCategoryPath,
  chineseConsolesPool,
  consolesPool,
  discsPool,
  giftsPool,
} from "../utils/catalogLists";
import { useLang } from "../i18n/LanguageContext";

export default function Home() {
  const [products, setProducts] = useState<IProduct[]>([]);
  const [categories, setCategories] = useState<ICategory[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [searchParams] = useSearchParams();
  const selectedCategory = searchParams.get("category") || "";
  const searchQuery = searchParams.get("search")?.toLowerCase() || "";
  const navigate = useNavigate();
  const { t } = useLang();

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      getProducts(),
      getCategories().catch(() => [] as ICategory[]),
    ])
      .then(([data, cats]) => {
        if (cancelled) return;
        setProducts(data || []);
        setCategories(cats || []);
        setLoading(false);
      })
      .catch((err) => {
        console.error("პროდუქტების წამოღების შეცდომა:", err);
        if (!cancelled) setLoading(false);
      });
    const unsub = subscribeProducts((list) => {
      if (!cancelled) setProducts(list);
    });
    return () => {
      cancelled = true;
      unsub();
    };
  }, []);

  const heroBanner = products?.find(
    (p) => p.category === "banner-hero" || p.isHeroBanner === true,
  );
  const middleBanner = products?.find((p) => p.category === "banner-middle");
  const bottomBanner = products?.find((p) => p.category === "banner-bottom");

  const homeSold = useMemo(() => {
    const catalog = (products || []).filter((p) => !isBannerProduct(p));
    return partitionByAvailability(catalog).sold;
  }, [products]);

  const thematic = useMemo(() => {
    const discs = discsPool(products, categories);
    const accessories = accessoriesPool(products, categories);
    const consoles = consolesPool(products, categories);
    const chinese = chineseConsolesPool(products, categories);
    const gifts = giftsPool(products, categories);
    return {
      discs,
      accessories,
      consoles,
      chinese,
      gifts,
      chinesePath: chineseCategoryPath(categories),
    };
  }, [products, categories]);

  const homeTitle = searchQuery
    ? `ძებნა: ${searchQuery}`
    : DEFAULT_TITLE;

  return (
    <div
      style={{
        minHeight: "100vh",
        backgroundColor: "transparent",
        color: "var(--text)",
        paddingBottom: "40px",
        overflowX: "hidden",
        fontFamily: "var(--font)",
      }}
    >
      <SeoHead
        title={homeTitle}
        description={DEFAULT_DESCRIPTION}
        path={searchQuery ? `/?search=${encodeURIComponent(searchQuery)}` : "/"}
        jsonLd={jsonLdGraph()}
        noindex={Boolean(searchQuery)}
      />
      {!searchQuery ? (
        <RetroStage>
          <HeroBanner heroBanner={heroBanner} searchQuery={searchQuery} />
        </RetroStage>
      ) : (
        <HeroBanner heroBanner={heroBanner} searchQuery={searchQuery} />
      )}
      <h1 className="home-seo-h1">{DEFAULT_TITLE}</h1>

      {/* 2. ყველაზე გაყიდვადი → /bestsellers */}
      <div style={{ overflow: "visible" }}>
        <BestSellersSlider
          products={products}
          loading={loading}
          searchQuery={searchQuery}
          selectedCategory={selectedCategory}
          mode="bestsellers"
          seeAllTo="/bestsellers"
          minItems={HOME_ROW_MIN}
        />
      </div>

      {/* 3. ახალი დამატებული → /newest */}
      {!searchQuery && (
        <div style={{ overflow: "visible" }}>
          <BestSellersSlider
            products={products}
            loading={loading}
            mode="newest"
            seeAllTo="/newest"
            minItems={HOME_ROW_MIN}
          />
        </div>
      )}

      {/* 4. პოპულარული ბრენდები */}
      {!searchQuery && (
        <LazyMount>
          <BrandsSection />
        </LazyMount>
      )}

      {/* შუა ბანერი */}
      {middleBanner && middleBanner.imageUrl && !searchQuery && (
        <div
          className="is-hot home-promo-banner"
          role="button"
          tabIndex={0}
          onClick={() => navigate("/category/PlayStation")}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              navigate("/category/PlayStation");
            }
          }}
        >
          <img
            src={middleBanner.imageUrl}
            alt="RetroBit — რეტრო კონსოლების შუა ბანერი"
          />
        </div>
      )}

      {/* Zoommer-like thematic category rows (manual arrows / swipe only).
          Priority: consoles → Chinese → gifts → discs → accessories. */}
      {!searchQuery && !loading && (
        <div style={{ overflow: "visible" }}>
          <BestSellersSlider
            products={thematic.consoles}
            loading={false}
            mode="products"
            title={t("consoles")}
            seeAllTo="/catalog/consoles"
            minItems={HOME_ROW_MIN}
          />
          <BestSellersSlider
            products={thematic.chinese}
            loading={false}
            mode="products"
            title={t("catChineseConsoles")}
            seeAllTo={thematic.chinesePath}
            minItems={HOME_ROW_MIN}
          />
          <BestSellersSlider
            products={thematic.gifts}
            loading={false}
            mode="products"
            title={t("gifts")}
            seeAllTo="/gifts"
            minItems={HOME_ROW_MIN}
          />
          <BestSellersSlider
            products={thematic.discs}
            loading={false}
            mode="products"
            title={t("catGames")}
            seeAllTo="/category/games"
            /* First disc should still appear — do not wait for HOME_ROW_MIN. */
            minItems={1}
          />
          <BestSellersSlider
            products={thematic.accessories}
            loading={false}
            mode="products"
            title={t("catAcc")}
            seeAllTo="/category/accessories"
            minItems={HOME_ROW_MIN}
          />
        </div>
      )}

      {/* ქვედა ბანერი */}
      {bottomBanner && bottomBanner.imageUrl && !searchQuery && (
        <div
          className="is-hot home-promo-banner"
          role="button"
          tabIndex={0}
          onClick={() => navigate("/category/PlayStation")}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              navigate("/category/PlayStation");
            }
          }}
        >
          <img
            src={bottomBanner.imageUrl}
            alt="RetroBit — რეტრო კონსოლების ქვედა ბანერი"
          />
        </div>
      )}

      {!searchQuery && (
        <LazyMount>
          <RecentlyViewed />
        </LazyMount>
      )}

      {/* ბოლოს გაყიდული — bottom sold block (active lists stay in-stock only) */}
      {!searchQuery && !loading && homeSold.length >= HOME_ROW_MIN && (
        <div className="section-gutter" style={{ paddingTop: "8px" }}>
          <SoldProductsSection products={homeSold} />
        </div>
      )}
    </div>
  );
}
