import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import type { IProduct } from "../types";
import { isBannerProduct } from "../utils/pricing";
import { useLang } from "../i18n/LanguageContext";
import { productPlatforms } from "../utils/productPlatforms";
import { isSold } from "../utils/productAvailability";
import ProductCard from "./ProductCard";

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
      if (!hay.includes(searchQuery)) return false;
      // Home search: active first later; sold still matchable (no home sold strip).
      return true;
    }

    // Featured carousel: in-stock only (sold section lives under catalog grids).
    if (isSold(p)) return false;

    if (selectedCategory && selectedCategory !== "All") {
      return p.category === selectedCategory;
    }
    return true;
  });

  const pool = searchQuery
    ? [...regularProducts].sort((a, b) => Number(isSold(a)) - Number(isSold(b)))
    : regularProducts;
  const slideProducts = searchQuery
    ? pool
    : pool.some((p) => p.isBestSeller)
      ? pool.filter((p) => p.isBestSeller)
      : pool;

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
            fontFamily: "var(--font)",
          }}
        >
          {searchQuery
            ? `🔍 ${t("searchResult")}: "${searchQuery}"`
            : selectedCategory
              ? `📂 ${selectedCategory}`
              : t("bestsellers")}
        </h2>
        <Link to="/category/PlayStation" className="see-all-link is-hot">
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
          იტვირთება...
        </div>
      ) : slideProducts.length === 0 ? (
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
          <div
            ref={sliderRef}
            className="bestsellers-track"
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
          >
            {slideProducts.map((product) => (
              <div key={product._id} className="slider-card">
                <ProductCard product={product} />
              </div>
            ))}
          </div>

          <div className="bestsellers-nav">
            <button
              type="button"
              aria-label="Previous"
              onClick={() =>
                sliderRef.current?.scrollBy({ left: -300, behavior: "smooth" })
              }
            >
              &lt;
            </button>
            <span className="bestsellers-dot is-active" />
            <span className="bestsellers-dot" />
            <button
              type="button"
              aria-label="Next"
              onClick={() =>
                sliderRef.current?.scrollBy({ left: 300, behavior: "smooth" })
              }
            >
              &gt;
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
