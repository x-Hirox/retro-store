import { useEffect, useLayoutEffect, useMemo, useState } from "react";
import {
  getProducts,
  peekProducts,
  subscribeProducts,
} from "../services/productService";
import { getCategories, peekCategories } from "../services/categoryService";
import type { ICategory, IProduct } from "../types";
import ProductCard from "../components/ProductCard";
import SoldProductsSection from "../components/SoldProductsSection";
import SeoHead from "../components/SeoHead";
import { isBannerProduct } from "../utils/pricing";
import { breadcrumbGraph, jsonLdGraph } from "../seo/site";
import { useLang } from "../i18n/LanguageContext";
import { hasGiftTag } from "../utils/tags";
import { isGiftCategory } from "../utils/categoryMatch";
import { partitionByAvailability } from "../utils/productAvailability";

/** Gift tag and/or gifts categoryId — same membership as admin multi-select. */
function isGiftProduct(product: IProduct, giftCategoryIds: Set<string>) {
  if (isBannerProduct(product)) return false;
  if (hasGiftTag(product.tags)) return true;
  const ids = Array.isArray(product.categoryIds) ? product.categoryIds : [];
  return ids.some((id) => giftCategoryIds.has(String(id)));
}

export default function Gifts() {
  const { t } = useLang();
  const [products, setProducts] = useState<IProduct[]>(
    () => peekProducts() || [],
  );
  const [categories, setCategories] = useState<ICategory[]>(
    () => peekCategories() || [],
  );
  const [loading, setLoading] = useState(() => !peekProducts());

  // Same soft seed as CategoryView: paint cache before paint, no full-page flash.
  useLayoutEffect(() => {
    const cachedProducts = peekProducts();
    const cachedCats = peekCategories();
    if (cachedProducts) {
      setProducts(cachedProducts);
      setLoading(false);
    } else {
      setLoading(true);
    }
    if (cachedCats) setCategories(cachedCats);
  }, []);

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
      })
      .catch(() => {
        if (cancelled) return;
        if (!peekProducts()) {
          setProducts([]);
          setCategories([]);
        }
      })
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
  }, []);

  const giftCategoryIds = useMemo(() => {
    const ids = new Set<string>();
    for (const cat of categories) {
      if (isGiftCategory(cat)) ids.add(String(cat._id));
    }
    return ids;
  }, [categories]);

  const gifts = useMemo(
    () => products.filter((p) => isGiftProduct(p, giftCategoryIds)),
    [products, giftCategoryIds],
  );
  const { active: activeGifts, sold: soldGifts } = useMemo(
    () => partitionByAvailability(gifts),
    [gifts],
  );

  const title = t("gifts");
  const description = t("giftsDesc");

  return (
    <div
      className="shop-page category-gifts"
      style={{
        padding: "18px 16px 48px",
        ["--banner-start" as string]: "#1F2937",
        ["--banner-end" as string]: "#3B0764",
        ["--banner-accent" as string]: "#6D28D9",
        background: "var(--surface)",
      }}
    >
      <SeoHead
        title={title}
        description={description}
        path="/gifts"
        jsonLd={jsonLdGraph([
          breadcrumbGraph([
            { name: t("home"), path: "/" },
            { name: title, path: "/gifts" },
          ]),
        ])}
      />
      <div className="shop-title-row">
        <h1 className="collection-title" style={{ color: "var(--text-h)" }}>
          {title}
        </h1>
      </div>
      <p style={{ textAlign: "center", marginBottom: 28 }}>{t("giftsLead")}</p>
      {loading ? (
        <p style={{ textAlign: "center" }}>{t("loading")}</p>
      ) : activeGifts.length === 0 && soldGifts.length === 0 ? (
        <div className="shop-empty-state">
          <p style={{ margin: 0 }}>{t("noProducts")}</p>
        </div>
      ) : (
        <>
          {activeGifts.length > 0 && (
            <div className="arcade-grid">
              {activeGifts.map((product) => (
                <ProductCard key={product._id} product={product} />
              ))}
            </div>
          )}
          <SoldProductsSection products={soldGifts} />
        </>
      )}
    </div>
  );
}
