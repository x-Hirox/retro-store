import { useEffect, useMemo, useState } from "react";
import {
  getProducts,
  invalidateProducts,
} from "../services/productService";
import type { IProduct } from "../types";
import ProductCard from "../components/ProductCard";
import SeoHead from "../components/SeoHead";
import { isBannerProduct } from "../utils/pricing";
import { breadcrumbGraph, jsonLdGraph } from "../seo/site";
import { useLang } from "../i18n/LanguageContext";

/** Admin tags field only — exact `საჩუქარი` / `gift`. No category/genre/bundle heuristics. */
const GIFT_TAGS = new Set(["საჩუქარი", "gift"]);

function isGiftProduct(product: IProduct) {
  if (isBannerProduct(product)) return false;
  return (product.tags || []).some((tag) =>
    GIFT_TAGS.has(String(tag || "").trim().toLowerCase()),
  );
}

export default function Gifts() {
  const { t } = useLang();
  const [products, setProducts] = useState<IProduct[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Always refetch — sessionStorage can keep old tags (e.g. mistaken საჩუქარი).
    invalidateProducts();
    getProducts()
      .then((data) => setProducts(data || []))
      .catch(() => setProducts([]))
      .finally(() => setLoading(false));
  }, []);

  const gifts = useMemo(() => products.filter(isGiftProduct), [products]);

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
        background: "#fff",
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
        <h1 className="collection-title" style={{ color: "#111827" }}>
          {title}
        </h1>
      </div>
      <p style={{ textAlign: "center", marginBottom: 28 }}>{t("giftsLead")}</p>
      {loading ? (
        <p style={{ textAlign: "center" }}>იტვირთება...</p>
      ) : gifts.length === 0 ? (
        <div className="shop-empty-state">
          <p style={{ margin: 0 }}>{t("noProducts")}</p>
        </div>
      ) : (
        <div className="arcade-grid">
          {gifts.map((product) => (
            <ProductCard key={product._id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}
