import { memo, useState } from "react";
import { Link } from "react-router-dom";
import type { IProduct } from "../types";
import { productPath } from "../seo/productUrl";
import { formatGel, getSalePrice, saleRange } from "../utils/pricing";
import HoloCard from "./HoloCard";
import { productImageAlt } from "../utils/imageAlt";
import {
  colorStock,
  productColors,
  productPhotos,
  totalStock,
} from "../utils/productColors";
import { useCart } from "../context/CartContext";
import { optimizedImage } from "../utils/optimizedImage";
import { useLang } from "../i18n/LanguageContext";
import FavoriteHeart from "./FavoriteHeart";
import { isConsoleProduct } from "../utils/productKind";
import { productCondition } from "../utils/productCondition";

/** Amber "დარჩა X" on cards: stock 1–3, except used single-unit consoles. */
function showLowStockBadge(product: IProduct, left: number): boolean {
  if (left <= 0 || left > 3) return false;
  if (
    left === 1 &&
    isConsoleProduct(product) &&
    productCondition(product) === "used"
  ) {
    return false;
  }
  return true;
}

function CartIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M6 6h15l-1.5 9h-12z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path d="M6 6 5 3H2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="9" cy="20" r="1.4" fill="currentColor" />
      <circle cx="18" cy="20" r="1.4" fill="currentColor" />
    </svg>
  );
}

function AddToCartBtn({ product, left }: { product: IProduct; left: number }) {
  const { cart, addToCart } = useCart();
  const added = cart.some((row) => row._id === product._id);
  return (
    <button
      type="button"
      className="card-add"
      disabled={added}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        addToCart({ ...product, stock: left });
      }}
    >
      <CartIcon />
      {added ? "კალათაშია" : "დამატება"}
    </button>
  );
}

/** Zoommer order: photo → badge → price → title → add */
function ProductCard({ product }: { product: IProduct }) {
  const { t } = useLang();
  const { original, final, discount, onSale } = getSalePrice(product);
  const range = saleRange(product);
  const left = totalStock(product);
  const sold = left <= 0;
  const low = showLowStockBadge(product, left);
  const fromPrice = range.min !== range.max;
  const colors = productColors(product);
  // At rest: admin მთავარი ფოტო. After swatch click: that color's photo (or main).
  const [previewColor, setPreviewColor] = useState<string | undefined>();
  const primary =
    productPhotos(product, previewColor)[0] || product.imageUrl || "";
  const thumb = primary ? optimizedImage(primary, 480) : "";

  const body = (
    <>
      <div className="card-photo">
        {sold && <span className="sold-badge">{t("sold")}</span>}
        {low && <span className="left-badge">დარჩა {left}</span>}
        {thumb ? (
          <img
            src={thumb}
            alt={productImageAlt(product)}
            width={480}
            height={480}
            loading="lazy"
            decoding="async"
            draggable={false}
          />
        ) : (
          <span className="card-photo-fallback" aria-hidden>
            🕹️
          </span>
        )}
        {onSale && !sold && !fromPrice && (
          <span className="card-sale">-{discount}%</span>
        )}
      </div>

      <div className="card-meta">
        <div className={`card-price${onSale && !fromPrice ? " is-sale" : ""}`}>
          <span className="card-price-now">
            {fromPrice ? `${formatGel(range.min)}-დან` : formatGel(final)}
          </span>
          {onSale && !fromPrice && (
            <span className="card-price-was">{formatGel(original)}</span>
          )}
        </div>

        <h3>{product.title}</h3>

        {colors.length > 1 && (
          <div className="card-colors" aria-label="ფერები">
            {colors.slice(0, 5).map((item) => {
              const on = previewColor === item.name;
              return (
                <button
                  key={item.name}
                  type="button"
                  className={`card-color${on ? " is-on" : ""}`}
                  style={{ background: item.hex }}
                  title={`${item.name} — ${colorStock(item)} ცალი`}
                  aria-label={item.name}
                  aria-pressed={on}
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setPreviewColor((prev) =>
                      prev === item.name ? undefined : item.name,
                    );
                  }}
                />
              );
            })}
          </div>
        )}
      </div>
    </>
  );

  return (
    <HoloCard className={`product-card glass-card${sold ? " is-sold" : ""}`}>
      <FavoriteHeart variant="card" productId={String(product._id)} />
      <Link to={productPath(product)} className="card-main" draggable={false}>
        {body}
      </Link>
      {!sold && <AddToCartBtn product={product} left={left} />}
    </HoloCard>
  );
}

export default memo(ProductCard);
