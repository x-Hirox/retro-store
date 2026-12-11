import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import type { ICategory, IProduct } from "../types";
import { getCategories, peekCategories } from "../services/categoryService";
import { isBannerProduct } from "../utils/pricing";
import { useLang } from "../i18n/LanguageContext";
import { productPlatforms } from "../utils/productPlatforms";
import { isSold } from "../utils/productAvailability";
import {
  HOME_ROW_MIN,
  HOME_ROW_PREVIEW,
  bestsellersPool,
  newestPool,
} from "../utils/catalogLists";
import ProductCard from "./ProductCard";
import CarouselArrow from "./CarouselArrow";

const DRAG_THRESHOLD = 8;
const EDGE_PAD = 12;
/** Zoommer-like ease duration (ms). */
const SCROLL_MS = 420;

export type ProductRowMode = "bestsellers" | "newest" | "products";

interface Props {
  products: IProduct[];
  loading: boolean;
  searchQuery?: string;
  selectedCategory?: string;
  /** Row filter. Default bestsellers. */
  mode?: ProductRowMode;
  /** Override heading; defaults from mode / search. */
  title?: string;
  /**
   * „ყველას ნახვა“ target. Defaults by mode (`/bestsellers` / `/newest`).
   * Pass `null` to hide the link (e.g. category-scoped rows).
   */
  seeAllTo?: string | null;
  /** Hide the whole row when fewer than this many cards (search ignored). */
  minItems?: number;
  /** Cap cards in the carousel (full list is on seeAllTo). */
  previewLimit?: number;
}

function trackCards(track: HTMLDivElement) {
  return Array.from(
    track.querySelectorAll<HTMLElement>(":scope > .slider-card"),
  );
}

function cardStep(track: HTMLDivElement) {
  const cards = trackCards(track);
  const first = cards[0];
  if (!first) return Math.max(220, Math.floor(track.clientWidth * 0.45));
  // Prefer measured center-to-center from first → second (includes gap).
  if (cards[1]) {
    return Math.max(1, cards[1].offsetLeft - first.offsetLeft);
  }
  const styles = window.getComputedStyle(track);
  const gap = Number.parseFloat(styles.columnGap || styles.gap || "16") || 16;
  return first.offsetWidth + gap;
}

function maxScrollLeft(track: HTMLDivElement) {
  return Math.max(0, track.scrollWidth - track.clientWidth);
}

/**
 * Index of the card whose left edge is closest to current scrollLeft.
 * Measures from the first card's offsetLeft so padding/base is correct.
 */
function nearestCardIndex(track: HTMLDivElement) {
  const cards = trackCards(track);
  if (!cards.length) return 0;
  const base = cards[0].offsetLeft;
  const step = cardStep(track);
  if (step <= 0) return 0;
  const raw = (track.scrollLeft - base) / step;
  return Math.max(0, Math.min(cards.length - 1, Math.round(raw)));
}

function targetForIndex(track: HTMLDivElement, index: number) {
  const cards = trackCards(track);
  if (!cards.length) return 0;
  const clamped = Math.max(0, Math.min(cards.length - 1, index));
  return Math.max(0, Math.min(maxScrollLeft(track), cards[clamped].offsetLeft));
}

function easeInOutCubic(t: number) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function defaultSeeAll(mode: ProductRowMode): string {
  if (mode === "newest") return "/newest";
  return "/bestsellers";
}

export default function BestSellersSlider({
  products,
  loading,
  searchQuery = "",
  selectedCategory = "",
  mode = "bestsellers",
  title,
  seeAllTo,
  minItems = HOME_ROW_MIN,
  previewLimit = HOME_ROW_PREVIEW,
}: Props) {
  const sliderRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number | null>(null);
  const animToken = useRef(0);
  const drag = useRef({
    pointerId: -1,
    startX: 0,
    startScroll: 0,
    moved: false,
  });
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);
  const { t } = useLang();
  const [categories, setCategories] = useState<ICategory[]>(
    () => peekCategories() || [],
  );

  useEffect(() => {
    let cancelled = false;
    getCategories()
      .then((list) => {
        if (!cancelled) setCategories(list || []);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const stopAnim = useCallback(() => {
    if (rafRef.current != null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    animToken.current += 1;
    const el = sliderRef.current;
    if (el) {
      el.style.scrollSnapType = "";
      el.style.scrollBehavior = "";
    }
  }, []);

  const syncEdges = useCallback(() => {
    const el = sliderRef.current;
    if (!el) {
      setCanPrev(false);
      setCanNext(false);
      return;
    }
    const max = maxScrollLeft(el);
    if (max <= EDGE_PAD) {
      setCanPrev(false);
      setCanNext(false);
      return;
    }
    setCanPrev(el.scrollLeft > EDGE_PAD);
    setCanNext(el.scrollLeft < max - EDGE_PAD);
  }, []);

  const animateTo = useCallback(
    (to: number) => {
      const el = sliderRef.current;
      if (!el) return;

      stopAnim();
      const token = animToken.current;
      const from = el.scrollLeft;
      const delta = to - from;

      // Drive scrollLeft ourselves — native smooth + mandatory snap fight and leave mid-cards.
      el.style.scrollSnapType = "none";
      el.style.scrollBehavior = "auto";

      if (Math.abs(delta) < 0.5) {
        el.scrollLeft = to;
        el.style.scrollSnapType = "";
        el.style.scrollBehavior = "";
        syncEdges();
        return;
      }

      const start = performance.now();
      const tick = (now: number) => {
        if (token !== animToken.current) return;
        const t = Math.min(1, (now - start) / SCROLL_MS);
        el.scrollLeft = from + delta * easeInOutCubic(t);
        if (t < 1) {
          rafRef.current = requestAnimationFrame(tick);
          return;
        }
        // Hard land on exact snap point (no mid-card float leftover).
        el.scrollLeft = to;
        rafRef.current = null;
        el.style.scrollSnapType = "";
        el.style.scrollBehavior = "";
        syncEdges();
      };
      rafRef.current = requestAnimationFrame(tick);
    },
    [stopAnim, syncEdges],
  );

  const settleToIndex = useCallback(
    (index: number) => {
      const el = sliderRef.current;
      if (!el) return;
      animateTo(targetForIndex(el, index));
    },
    [animateTo],
  );

  const endDrag = (pointerId: number) => {
    const node = sliderRef.current;
    if (drag.current.pointerId !== pointerId) return;
    if (node) {
      if (node.hasPointerCapture(pointerId)) {
        node.releasePointerCapture(pointerId);
      }
      node.style.cursor = "grab";
      settleToIndex(nearestCardIndex(node));
    }
    drag.current.pointerId = -1;
  };

  const scrollByCards = (dir: -1 | 1) => {
    const el = sliderRef.current;
    if (!el) return;
    // One full card (width+gap) per click — rAF ease lands flush on offsetLeft.
    settleToIndex(nearestCardIndex(el) + dir);
  };

  useEffect(() => {
    const el = sliderRef.current;
    if (!el) return;
    syncEdges();
    const onScroll = () => {
      if (rafRef.current == null) syncEdges();
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    const observer = new ResizeObserver(() => syncEdges());
    observer.observe(el);
    return () => {
      el.removeEventListener("scroll", onScroll);
      observer.disconnect();
      stopAnim();
    };
  }, [products, loading, searchQuery, selectedCategory, mode, syncEdges, stopAnim]);

  let slideProducts: IProduct[];

  if (searchQuery) {
    const matched = products.filter((p) => {
      if (isBannerProduct(p)) return false;
      const hay =
        `${p.title || ""} ${p.description || ""} ${p.category || ""} ${productPlatforms(p).join(" ")} ${p.genre || ""} ${(p.tags || []).join(" ")}`.toLowerCase();
      return hay.includes(searchQuery);
    });
    // Home search: active first; sold still matchable (no home sold strip in this row).
    slideProducts = [...matched].sort(
      (a, b) => Number(isSold(a)) - Number(isSold(b)),
    );
  } else if (mode === "newest") {
    slideProducts = newestPool(products).slice(0, previewLimit);
  } else if (mode === "products") {
    // Caller passes an already-filtered active list (thematic rows).
    slideProducts = products
      .filter((p) => !isBannerProduct(p) && !isSold(p))
      .slice(0, previewLimit);
  } else {
    // bestsellers (default) — optional legacy category filter for ?category=
    let pool = bestsellersPool(products, categories);
    if (selectedCategory && selectedCategory !== "All") {
      pool = pool.filter((p) => p.category === selectedCategory);
    }
    slideProducts = pool.slice(0, previewLimit);
  }

  const resolvedSeeAll =
    seeAllTo === null
      ? null
      : seeAllTo === undefined
        ? searchQuery
          ? null
          : defaultSeeAll(mode)
        : seeAllTo;

  const heading =
    title ||
    (searchQuery
      ? `🔍 ${t("searchResult")}: "${searchQuery}"`
      : selectedCategory
        ? `📂 ${selectedCategory}`
        : mode === "newest"
          ? t("newest")
          : t("bestsellers"));

  // Sparse home/category rows: hide (search always shows).
  if (
    !loading &&
    !searchQuery &&
    slideProducts.length > 0 &&
    slideProducts.length < minItems
  ) {
    return null;
  }
  if (!loading && !searchQuery && slideProducts.length === 0) {
    return null;
  }

  const showArrows =
    !loading && slideProducts.length > 0 && (canPrev || canNext);

  return (
    <div className="section-gutter" style={{ overflow: "visible" }}>
      <div
        className="product-row-head"
        style={{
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
          {heading}
        </h2>
        {resolvedSeeAll && (
          <Link to={resolvedSeeAll} className="see-all-link is-hot">
            {t("seeAll")}
          </Link>
        )}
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
        <div className="carousel-rail">
          <div
            ref={sliderRef}
            className="bestsellers-track"
            onPointerDown={(event) => {
              const node = sliderRef.current;
              // Keep native touch pan; only mouse/pen drag-scroll.
              if (!node || event.pointerType === "touch") return;
              stopAnim();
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
                node.style.scrollSnapType = "none";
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

          {showArrows && (
            <>
              <CarouselArrow
                dir="prev"
                label="წინა"
                hidden={!canPrev}
                onClick={() => scrollByCards(-1)}
              />
              <CarouselArrow
                dir="next"
                label="შემდეგი"
                hidden={!canNext}
                onClick={() => scrollByCards(1)}
              />
            </>
          )}
        </div>
      )}
    </div>
  );
}
