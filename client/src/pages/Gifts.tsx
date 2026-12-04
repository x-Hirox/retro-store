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
        padding: "28px 16px 48px",
        ["--banner" as string]: "#3b0a24",
        ["--cat-neon" as string]: "#ec4899",
        ["--cat-neon-alt" as string]: "#f472b6",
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
        <span className="ny-orb" aria-hidden />
        <h1 className="collection-title" style={{ color: "#ec4899" }}>
          {title}
        </h1>
        <span className="ny-orb ny-orb-alt" aria-hidden />
      </div>
      <p style={{ textAlign: "center", marginBottom: 28 }}>{t("giftsLead")}</p>
      {loading ? (
        <p style={{ textAlign: "center" }}>იტვირთება...</p>
      ) : gifts.length === 0 ? (
        <p style={{ textAlign: "center" }}>{t("noProducts")}</p>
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
