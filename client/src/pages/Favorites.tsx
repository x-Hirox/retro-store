import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import ProductCard from "../components/ProductCard";
import SeoHead from "../components/SeoHead";
import { useFavorites } from "../context/FavoritesContext";
import { useLang } from "../i18n/LanguageContext";
import { getProducts } from "../services/productService";
import type { IProduct } from "../types";

export default function Favorites() {
  const { t, lang } = useLang();
  const { favoriteIds, ready } = useFavorites();
  const [catalog, setCatalog] = useState<IProduct[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    getProducts()
      .then((list) => {
        if (cancelled) return;
        setCatalog(list);
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setCatalog([]);
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const products = useMemo(() => {
    if (!favoriteIds.length) return [] as IProduct[];
    const byId = new Map(catalog.map((p) => [String(p._id), p] as const));
    return favoriteIds
      .map((id) => byId.get(id))
      .filter((p): p is IProduct => Boolean(p));
  }, [catalog, favoriteIds]);

  const title = t("favorites");
  const empty = !loading && ready && products.length === 0;

  return (
    <div className="favorites-page shop-page">
      <SeoHead
        title={title}
        description={
          lang === "ka"
            ? "შენი RetroBit ფავორიტები."
            : "Your RetroBit favorites."
        }
        path="/favorites"
        noindex
      />

      <div className="favorites-page-heading">
        <h1>{title}</h1>
        {favoriteIds.length > 0 ? (
          <p className="favorites-page-count">
            {favoriteIds.length}{" "}
            {lang === "ka" ? "ნივთი" : favoriteIds.length === 1 ? "item" : "items"}
          </p>
        ) : null}
      </div>

      {loading || !ready ? (
        <p className="pd-status">{t("loading")}</p>
      ) : empty ? (
        <div className="pd-status favorites-empty">
          <h2>{t("favoritesEmpty")}</h2>
          <p>{t("favoritesEmptyHint")}</p>
          <Link to="/" className="pd-add-cart">
            {lang === "ka" ? "პროდუქტების დათვალიერება" : "Browse products"}
          </Link>
        </div>
      ) : (
        <div className="arcade-grid">
          {products.map((product) => (
            <ProductCard key={product._id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}
