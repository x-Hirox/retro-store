import { useEffect, useMemo, useState } from "react";
import { useLocation, useParams } from "react-router-dom";
import { getProducts, subscribeProducts } from "../services/productService";
import { getCategories } from "../services/categoryService";
import type { ICategory, IProduct } from "../types";
import ProductCard from "../components/ProductCard";
import SoldProductsSection from "../components/SoldProductsSection";
import SeoHead from "../components/SeoHead";
import { breadcrumbGraph, jsonLdGraph } from "../seo/site";
import { useLang } from "../i18n/LanguageContext";
import {
  bestsellersPool,
  consolesPool,
  newestPool,
} from "../utils/catalogLists";
import { partitionByAvailability } from "../utils/productAvailability";

export type CatalogListKind = "bestsellers" | "newest" | "consoles";

function resolveKind(pathname: string, param?: string): CatalogListKind {
  const raw = (param || pathname.split("/").filter(Boolean).pop() || "")
    .toLowerCase()
    .trim();
  if (raw === "newest") return "newest";
  if (raw === "consoles") return "consoles";
  return "bestsellers";
}

export default function CatalogList() {
  const { kind: rawKind } = useParams<{ kind: string }>();
  const { pathname } = useLocation();
  const kind = resolveKind(pathname, rawKind);
  const { t } = useLang();
  const [products, setProducts] = useState<IProduct[]>([]);
  const [categories, setCategories] = useState<ICategory[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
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
        setProducts([]);
        setCategories([]);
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
  }, [kind]);

  const list = useMemo(() => {
    if (kind === "newest") return newestPool(products, true);
    if (kind === "consoles") return consolesPool(products, categories, true);
    return bestsellersPool(products, categories, true);
  }, [products, categories, kind]);
  const { active: activeProducts, sold: soldProducts } = useMemo(
    () => partitionByAvailability(list),
    [list],
  );

  const title =
    kind === "newest"
      ? t("newest")
      : kind === "consoles"
        ? t("consoles")
        : t("bestsellers");
  const path =
    kind === "newest"
      ? "/newest"
      : kind === "consoles"
        ? "/catalog/consoles"
        : "/bestsellers";
  const description =
    kind === "newest"
      ? "ახალი დამატებული რეტრო კონსოლები, თამაშები და აქსესუარები RetroBit-ზე."
      : kind === "consoles"
        ? "რეტრო კონსოლები RetroBit-ზე — Nintendo, PlayStation, Xbox, Sega და სხვა."
        : "ყველაზე გაყიდვადი რეტრო კონსოლები, თამაშები და აქსესუარები RetroBit-ზე.";

  return (
    <div
      className="shop-page"
      style={{
        padding: "18px 16px 48px",
        background: "var(--surface)",
        minHeight: "60vh",
      }}
    >
      <SeoHead
        title={title}
        description={description}
        path={path}
        jsonLd={jsonLdGraph([
          breadcrumbGraph([
            { name: t("home"), path: "/" },
            { name: title, path },
          ]),
        ])}
      />
      <div className="shop-title-row">
        <h1 className="collection-title" style={{ color: "var(--text-h)" }}>
          {title}
        </h1>
      </div>
      <p
        style={{
          textAlign: "center",
          marginBottom: 18,
          color: "var(--text)",
          fontSize: "0.95rem",
        }}
      >
        ნაპოვნია {activeProducts.length} პროდუქტი
        {soldProducts.length > 0 ? ` · გაყიდული ${soldProducts.length}` : ""}
      </p>

      {loading ? (
        <p style={{ textAlign: "center" }}>{t("loading")}</p>
      ) : activeProducts.length === 0 && soldProducts.length === 0 ? (
        <div className="shop-empty-state">
          <p style={{ margin: 0 }}>{t("noProducts")}</p>
        </div>
      ) : (
        <>
          {activeProducts.length > 0 && (
            <div className="arcade-grid">
              {activeProducts.map((product) => (
                <ProductCard key={product._id} product={product} />
              ))}
            </div>
          )}
          <SoldProductsSection products={soldProducts} />
        </>
      )}
    </div>
  );
}
