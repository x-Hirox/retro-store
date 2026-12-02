import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import type { IProduct } from "../types";
import { productPath } from "../seo/productUrl";
import { formatGel, getSalePrice, isBannerProduct, saleRange } from "../utils/pricing";
import HoloCard from "./HoloCard";
import { useLang } from "../i18n/LanguageContext";
import { colorStock, totalStock } from "../utils/productColors";
import { optimizedImage } from "../utils/optimizedImage";
import { productPlatforms } from "../utils/productPlatforms";
import { productImageAlt } from "../utils/imageAlt";

const DRAG_THRESHOLD = 8;

interface Props {
  products: IProduct[];
  loading: boolean;
  searchQuery: string;
  selectedCategory: string;
}

export default function BestSellersSlider({
  products,
  loading,
  searchQuery,
  selectedCategory,
}: Props) {
  const sliderRef = useRef<HTMLDivElement>(null);
  const paused = useRef(false);
  const drag = useRef({
    pointerId: -1,
    startX: 0,
    startScroll: 0,
    moved: false,
  });
  const { t } = useLang();

  const endDrag = (pointerId: number) => {
    const node = sliderRef.current;
    if (drag.current.pointerId !== pointerId) return;
    if (node) {
      if (node.hasPointerCapture(pointerId)) {
        node.releasePointerCapture(pointerId);
      }
      node.style.cursor = "grab";
      node.style.scrollBehavior = "smooth";
    }
    drag.current.pointerId = -1;
    paused.current = false;
  };

  useEffect(() => {
    const el = sliderRef.current;
    if (!el) return;
    const id = window.setInterval(() => {
      if (paused.current || el.scrollWidth <= el.clientWidth + 8) return;
      const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 12;
      el.scrollTo({
        left: atEnd ? 0 : el.scrollLeft + el.clientWidth,
        behavior: "smooth",
      });
    }, 4500);
    return () => window.clearInterval(id);
  }, [products, loading, searchQuery, selectedCategory]);

  const regularProducts = products.filter((p) => {
    if (isBannerProduct(p)) return false;

    if (searchQuery) {
      const hay = `${p.title || ""} ${p.description || ""} ${p.category || ""} ${productPlatforms(p).join(" ")} ${p.genre || ""} ${(p.tags || []).join(" ")}`.toLowerCase();
      return hay.includes(searchQuery);
    }

    if (selectedCategory && selectedCategory !== "All") {
      return p.category === selectedCategory;
    }
    return true;
  });

  return (
    <div className="section-gutter" style={{ overflow: "visible" }}>
      <div
        style={{
          marginBottom: "14px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          overflow: "visible",
        }}
      >
        <h2
          className="section-title"
          style={{
            color: "var(--text-h)",
            fontWeight: "900",
            letterSpacing: "0.8px",
            fontFamily: "'Noto Serif Georgian', serif",
          }}
        >
          {searchQuery
            ? `🔍 ${t("searchResult")}: "${searchQuery}"`
            : selectedCategory
              ? `📂 ${selectedCategory}`
              : t("bestsellers")}
        </h2>
        <Link to="/category/playstation" className="see-all-link is-hot">
          {t("seeAll")}
        </Link>
      </div>

      {loading ? (
        <div
          style={{
            textAlign: "center",
            fontSize: "1rem",
            color: "var(--text)",
            marginTop: "24px",
          }}
        >
          {t("loading")}
        </div>
      ) : regularProducts.length === 0 ? (
        <div
          style={{
            textAlign: "center",
            padding: "24px",
            backgroundColor: "var(--code-bg)",
            borderRadius: "12px",
            border: "1px solid var(--border)",
          }}
        >
          <p style={{ color: "var(--text)", fontSize: "0.95rem" }}>
            {t("noProducts")}
          </p>
        </div>
      ) : (
        <div style={{ position: "relative", overflow: "visible" }}>
          {/* 👈 აქ დავამატეთ paddingTop და overflow: visible, რომ ბარათს ზემოთ ასვლისას ჰქონდეს ადგილი */}
          <div
            ref={sliderRef}
            onMouseEnter={() => {
              paused.current = true;
            }}
            onMouseLeave={() => {
              if (drag.current.pointerId === -1) paused.current = false;
            }}
            onPointerDown={(event) => {
              const node = sliderRef.current;
              if (!node || event.pointerType === "touch") return;
              paused.current = true;
              drag.current = {
                pointerId: event.pointerId,
                startX: event.clientX,
                startScroll: node.scrollLeft,
                moved: false,
              };
            }}
            onPointerMove={(event) => {
              const node = sliderRef.current;
              if (!node || drag.current.pointerId !== event.pointerId) return;
              const dx = event.clientX - drag.current.startX;
              if (!drag.current.moved) {
                if (Math.abs(dx) < DRAG_THRESHOLD) return;
                drag.current.moved = true;
                node.setPointerCapture(event.pointerId);
                node.style.cursor = "grabbing";
                node.style.scrollBehavior = "auto";
              }
              node.scrollLeft = drag.current.startScroll - dx;
            }}
            onPointerUp={(event) => endDrag(event.pointerId)}
            onPointerCancel={(event) => endDrag(event.pointerId)}
            onClickCapture={(event) => {
              if (!drag.current.moved) return;
              event.preventDefault();
              event.stopPropagation();
              drag.current.moved = false;
            }}
            style={{
              display: "flex",
              gap: "16px",
              overflowX: "auto",
              overflowY: "visible",
              scrollBehavior: "smooth",
              paddingTop: "10px",
              paddingBottom: "10px",
              scrollbarWidth: "none",
              cursor: "grab",
              userSelect: "none",
              touchAction: "pan-x",
            }}
          >
            {(regularProducts.some((p) => p.isBestSeller)
              ? regularProducts.filter((p) => p.isBestSeller)
              : regularProducts
            ).map((product) => {
              const sale = getSalePrice(product);
              const range = saleRange(product);
              return (
              <Link
                key={product._id}
                to={productPath(product)}
                className="product-card-link slider-card"
                draggable={false}
              >
              <HoloCard className="product-card glass-card">
                {totalStock(product) <= 0 && (
                  <span className="sold-badge">SOLD</span>
                )}
                {totalStock(product) > 0 && totalStock(product) <= 3 && (
                  <span className="left-badge">დარჩა {totalStock(product)}</span>
                )}
                {sale.discount > 0 && totalStock(product) > 0 && (
                <span
                  style={{
                    position: "absolute",
                    top: "20px",
                    left: "20px",
                    backgroundColor: "#0066ff",
                    color: "#fff",
                    fontSize: "0.75rem",
                    fontWeight: "bold",
                    padding: "3px 8px",
                    borderRadius: "10px",
                    zIndex: 2,
                  }}
                >
                  -{sale.discount}%
                </span>
                )}

                <div className="card-photo">
                  {product.imageUrl ? (
                    <img
                      src={optimizedImage(product.imageUrl, 400)}
                      alt={productImageAlt(product)}
                      width={400}
                      height={400}
                      loading="lazy"
                      decoding="async"
                      draggable={false}
                    />
                  ) : (
                    <span style={{ fontSize: "3rem" }}>🕹️</span>
                  )}
                </div>

                <div
                  style={{
                    padding: "8px 0 0 0",
                    display: "flex",
                    flexDirection: "column",
                    flex: 1,
                  }}
                >
                  <h3
                    style={{
                      margin: "0 0 6px 0",
                      color: "var(--text-h)",
                      fontSize: "var(--fs-card-title)",
                      fontWeight: "bold",
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                    }}
                  >
                    {product.title}
                  </h3>
                  {!!product.colors?.length && (
                    <div className="card-colors" aria-label="ფერები">
                      {product.colors.slice(0, 5).map((item) => (
                        <i
                          key={item.name}
                          style={{ background: item.hex }}
                          title={`${item.name} — ${colorStock(item)} ცალი`}
                        />
                      ))}
                    </div>
                  )}

                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "5px",
                      marginBottom: "8px",
                    }}
                  >
                    <span style={{ color: "#f59e0b", fontSize: "0.85rem" }}>
                      ★
                    </span>
                    <span style={{ fontSize: "0.8rem", color: "var(--text)" }}>
                      4.8 (399)
                    </span>
                  </div>

                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "8px",
                      marginTop: "auto",
                    }}
                  >
                    <span
                      style={{
                        fontSize: "var(--fs-price)",
                        fontWeight: "800",
                        color: "var(--text-h)",
                      }}
                    >
                      {range.min !== range.max
                        ? `${formatGel(range.min)}-დან`
                        : formatGel(sale.final)}
                    </span>
                    {sale.discount > 0 && (
                    <span
                      style={{
                        fontSize: "0.8rem",
                        color: "var(--text)",
                        textDecoration: "line-through",
                      }}
                    >
                      {formatGel(sale.original)}
                    </span>
                    )}
                  </div>
                </div>
              </HoloCard>
              </Link>
            );
            })}
          </div>

          {/* ღილაკები */}
          <div
            style={{
              display: "flex",
              justifyContent: "center",
              alignItems: "center",
              gap: "10px",
              marginTop: "12px",
            }}
          >
            <button
              onClick={() =>
                sliderRef.current?.scrollBy({ left: -300, behavior: "smooth" })
              }
              style={{
                backgroundColor: "#222",
                color: "#fff",
                border: "none",
                borderRadius: "50%",
                width: "32px",
                height: "32px",
                cursor: "pointer",
                fontWeight: "bold",
              }}
            >
              &lt;
            </button>
            <span
              style={{
                width: "24px",
                height: "8px",
                borderRadius: "4px",
                backgroundColor: "#0066ff",
              }}
            ></span>
            <span
              style={{
                width: "8px",
                height: "8px",
                borderRadius: "50%",
                backgroundColor: "#555",
              }}
            ></span>
            <button
              onClick={() =>
                sliderRef.current?.scrollBy({ left: 300, behavior: "smooth" })
              }
              style={{
                backgroundColor: "#222",
                color: "#fff",
                border: "none",
                borderRadius: "50%",
                width: "32px",
                height: "32px",
                cursor: "pointer",
                fontWeight: "bold",
              }}
            >
              &gt;
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
