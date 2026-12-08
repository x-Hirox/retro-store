import type { IProduct } from "../types";
import { useLang } from "../i18n/LanguageContext";
import ProductCard from "./ProductCard";

/** Dimmed sold grid under catalog actives (category / gifts). */
export default function SoldProductsSection({
  products,
}: {
  products: IProduct[];
}) {
  const { t } = useLang();
  if (!products.length) return null;

  return (
    <section className="sold-products-section" aria-label={t("soldSection")}>
      <h2 className="section-title sold-products-title">{t("soldSection")}</h2>
      <div className="arcade-grid">
        {products.map((product) => (
          <ProductCard key={product._id} product={product} />
        ))}
      </div>
    </section>
  );
}
