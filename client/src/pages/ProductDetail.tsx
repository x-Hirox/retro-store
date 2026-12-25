import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useParams, useNavigate, Link, useLocation } from "react-router-dom";
import { getProductById, getProducts } from "../services/productService";
import { useCart } from "../context/CartContext";
import type { IProduct } from "../types";
import { trackRecentlyViewed } from "../utils/recentlyViewed";
import { bundleTogether, formatGel, getSalePrice } from "../utils/pricing";
import { useLang } from "../i18n/LanguageContext";
import { suggestAddons, suggestSimilar } from "../utils/shopAddons";
import PaymentMarks from "../components/PaymentMarks";
import ProductCard from "../components/ProductCard";
import SeoHead from "../components/SeoHead";
import { productImageAlt } from "../utils/imageAlt";
import { platformsLabel } from "../utils/productPlatforms";
import {
  productJsonLd,
  productPath,
  productSeoDescription,
  productSeoTitle,
} from "../seo/product";
import { matchProduct, shortProductId } from "../seo/productUrl";
import { productKeywords } from "../utils/tags";
import {
  availableStock,
  cartLineKey,
  colorStock,
  findColor,
  firstInStockColor,
  productColors,
  productPhotos,
  totalStock,
  withSelectedColor,
} from "../utils/productColors";
import { specGroups, splitProductCopy } from "../utils/productSpecs";
import { optimizedImage } from "../utils/optimizedImage";
import {
  conditionLabel,
  productCondition,
} from "../utils/productCondition";
import { trackViewContent } from "../lib/analytics";
import {
  extractYoutubeId,
  toYoutubeEmbedUrl,
  toYoutubeLightboxEmbedUrl,
  youtubeThumbUrl,
} from "../utils/youtube";
import FavoriteHeart from "../components/FavoriteHeart";
import { inferProductBrand } from "../utils/brandMatch";
import { shippingNoteShortKa } from "../utils/shipping";
import { useShippingRates } from "../hooks/useShippingRates";

type ShopTab = "accessories" | "similar" | "specs";

export default function ProductDetail() {
  const { slugId = "" } = useParams<{ slugId: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { cart, addToCart, closeCartDrawer } = useCart();
  const { t } = useLang();
  const rates = useShippingRates();
  const [product, setProduct] = useState<IProduct | null>(null);
  const [addons, setAddons] = useState<IProduct[]>([]);
  const [similar, setSimilar] = useState<IProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [photo, setPhoto] = useState(0);
  const [qty, setQty] = useState(1);
  const [colorName, setColorName] = useState("");
  /** Gallery follows a color only after the shopper clicks a swatch (initial hero = main). */
  const [colorPicked, setColorPicked] = useState(false);
  const [sticky, setSticky] = useState(false);
  const [bundleOn, setBundleOn] = useState(true);
  const [tab, setTab] = useState<ShopTab>("similar");
  const ctaRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!slugId) {
      setProduct(null);
      setError("პროდუქტი ვერ მოიძებნა.");
      setLoading(false);
      return;
    }
    let cancelled = false;
    setProduct(null);
    setAddons([]);
    setSimilar([]);
    setLoading(true);
    setError(null);
    setPhoto(0);
    setQty(1);
    setColorName("");
    setColorPicked(false);
    setSticky(false);
    setBundleOn(true);
    setTab("similar");
    getProductById(slugId)
      .then((data) => {
        if (cancelled) return;
        setProduct(data);
        // Cover-first: no color selected until the shopper clicks a swatch.
        setColorName("");
        trackRecentlyViewed(data);
        setLoading(false);
        getProducts()
          .then((list) => {
            if (cancelled) return;
            const nextAddons = suggestAddons(data, list, 8);
            const nextSimilar = suggestSimilar(data, list, 8);
            setAddons(nextAddons);
            setSimilar(nextSimilar);
            setTab(
              nextAddons.length && totalStock(data) > 0
                ? "accessories"
                : "similar",
            );
          })
          .catch(() => {
            if (cancelled) return;
            setAddons([]);
            setSimilar([]);
          });
      })
      .catch(() => {
        if (cancelled) return;
        setProduct(null);
        setError("პროდუქტი ვერ მოიძებნა.");
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [slugId]);

  useEffect(() => {
    if (loading || !product) return;
    if (!matchProduct([product], slugId)) return;
    const canonical = productPath(product);
    if (location.pathname !== canonical) {
      navigate(canonical, { replace: true });
    }
  }, [product, loading, slugId, location.pathname, navigate]);

  useEffect(() => {
    if (!product) return;
    const sale = getSalePrice(product);
    trackViewContent({
      id: String(product._id),
      name: product.title,
      price: sale.final,
      quantity: 1,
      category: product.category,
    });
  }, [product]);

  useEffect(() => {
    const el = ctaRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => setSticky(!entry.isIntersecting),
      { threshold: 0.15, rootMargin: "0px 0px -40px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [product?._id, product?.stock]);

  const copy = useMemo(
    () => splitProductCopy(product?.description || ""),
    [product?.description],
  );
  const facts = useMemo(() => {
    if (!product) return [];
    const extra = [
      platformsLabel(product)
        ? { label: "პლატფორმა", value: platformsLabel(product) }
        : null,
      product.category ? { label: "კატეგორია", value: product.category } : null,
      product.genre ? { label: "ჟანრი", value: product.genre } : null,
      { label: "მდგომარეობა", value: conditionLabel(productCondition(product)) },
    ].filter(Boolean) as { label: string; value: string }[];
    const merged = [...copy.specs];
    for (const row of extra) {
      const idx = merged.findIndex((item) => item.label === row.label);
      if (row.label === "მდგომარეობა" && idx >= 0) {
        merged[idx] = row;
      } else if (idx < 0) {
        merged.push(row);
      }
    }
    return merged;
  }, [copy.specs, product]);
  const groups = useMemo(() => specGroups(facts), [facts]);

  if (loading) {
    return (
      <div className="pd-page" aria-busy="true">
        <div className="pd-status">იტვირთება...</div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="pd-status">
        <SeoHead
          title="პროდუქტი ვერ მოიძებნა"
          description="ეს პროდუქტი აღარ არის RetroBit-ზე."
          path={slugId ? `/product/${slugId}` : "/"}
          noindex
        />
        <h1>{error || "პროდუქტი არ არსებობს"}</h1>
        <button type="button" className="pd-ghost" onClick={() => navigate("/")}>
          მთავარ გვერდზე დაბრუნება
        </button>
      </div>
    );
  }

  const colors = productColors(product);
  const selected = colorPicked ? findColor(product, colorName) : undefined;
  const priced = selected
    ? withSelectedColor(product, selected.name)
    : withSelectedColor(product, undefined);
  const stock = selected
    ? availableStock(product, selected.name)
    : totalStock(product);
  const anyLeft = totalStock(product) > 0;
  const sale = getSalePrice(priced);
  const inCart =
    cart.find((item) => cartLineKey(item) === cartLineKey(priced))
      ?.quantity ?? 0;
  const autoColor = firstInStockColor(product);
  const maxQty = Math.max(
    1,
    selected ? colorStock(selected) : autoColor ? colorStock(autoColor) : stock,
  );
  const photos = productPhotos(product, colorPicked ? colorName : undefined);
  const brandCrumb =
    inferProductBrand(product) || product.category || "კატეგორია";
  const categoryPath = `/category/${encodeURIComponent(brandCrumb)}`;
  const bundleMate =
    similar.find((item) => totalStock(item) > 0) || addons[0] || null;
  const bundleSale = bundleMate ? getSalePrice(bundleMate) : null;
  const bundleDeal =
    bundleSale && bundleOn
      ? bundleTogether(sale.final, bundleSale.final)
      : { separate: sale.final, together: sale.final, extraPct: 0 };
  const bundleTotal = bundleDeal.together;
  /* Honest strikethrough: item sale originals only — never a fake stack % */
  const bundleWas =
    bundleOn && bundleSale
      ? sale.original + bundleSale.original
      : sale.original;
  const path = productPath(product);
  const description = productSeoDescription(product, sale.final);
  const keywords = productKeywords(product);
  const jsonLd = productJsonLd(product);
  const notifyHref = `mailto:retrobit.support@gmail.com?subject=${encodeURIComponent(
    `შემატყობინე: ${product.title}`,
  )}`;

  const add = (goCheckout: boolean, withBundle = false) => {
    // Variants present but no swatch yet → auto-select first in-stock color.
    let chosen = selected?.name || "";
    if (colors.length > 0 && !chosen) {
      const auto = firstInStockColor(product);
      if (!auto) return;
      chosen = auto.name;
      setColorName(chosen);
      setColorPicked(true);
      setPhoto(0);
    }
    const cartLine = withSelectedColor(product, chosen || undefined);
    if ((cartLine.stock ?? 0) <= 0) return;
    addToCart(cartLine, qty, { drawer: !goCheckout });
    if (withBundle && bundleMate && totalStock(bundleMate) > 0) {
      addToCart(bundleMate, 1, { drawer: !goCheckout });
    }
    if (goCheckout) {
      closeCartDrawer();
      navigate("/checkout");
    }
  };

  return (
    <div className={`pd-page nbit-slot${sticky && stock > 0 ? " has-sticky" : ""}`}>
      <SeoHead
        title={productSeoTitle(product, sale.final)}
        description={description}
        path={path}
        image={photos[0] || product.imageUrl}
        type="product"
        jsonLd={jsonLd}
        keywords={keywords}
      />

      <nav className="pd-crumbs" aria-label="გზა">
        <Link to="/">მთავარი</Link>
        <span>/</span>
        <Link to={categoryPath}>{brandCrumb}</Link>
      </nav>

      <div className="pd-heading">
        <div>
          <p className="pd-kicker">{platformsLabel(product) || product.category}</p>
          <h1>{product.title}</h1>
        </div>
        <p className="pd-sku">#{shortProductId(product._id)}</p>
      </div>

      <div className="pd-layout">
        <ProductPhotos
          key={`${product._id}:${colorPicked ? colorName || "color" : "cover"}`}
          productId={String(product._id)}
          title={product.title}
          photos={photos}
          youtubeUrl={product.youtubeUrl}
          active={photo}
          onSelect={setPhoto}
          soldLabel={!anyLeft ? t("soldStatus") : ""}
        />

        <div className="pd-facts-slot">
          <div className="pd-facts">
            {facts.length > 0 ? (
              <dl className="pd-spec-table">
                {facts.slice(0, 7).map((row) => (
                  <div key={row.label}>
                    <dt>{row.label}</dt>
                    <dd>{row.value}</dd>
                  </div>
                ))}
              </dl>
            ) : null}
            {copy.intro ? <ExpandableProductDesc text={copy.intro} /> : null}
            {!facts.length && !copy.intro ? (
              <ExpandableProductDesc text={product.description} />
            ) : null}
          </div>
        </div>

        <div className="pd-buy-slot">
          <aside className="pd-buy">
            <div className={`pd-price${sale.onSale ? " is-sale" : ""}`}>
              <strong>{formatGel(sale.final)}</strong>
              {sale.onSale && (
                <>
                  <s>{formatGel(sale.original)}</s>
                  <em>-{sale.discount}%</em>
                </>
              )}
            </div>
            {!(anyLeft && stock > 0) && (
              <p className="pd-out" role="status">
                {t("soldStatus")}
              </p>
            )}

            <div className="pd-trust">
              <span className={stock > 0 ? "is-in" : "is-out"}>
                {stock > 0 ? "მარაგშია" : t("soldStatus")}
              </span>
              <span>თბილისი</span>
            </div>

            {colors.length > 0 && (
              <div className="pd-colors">
                <p className="pd-color-label">
                  {t("colorLabel")}:{" "}
                  <strong>
                    {selected?.name || (colorPicked ? "—" : "აირჩიე")}
                  </strong>
                </p>
                <div
                  className="pd-dots"
                  role="listbox"
                  aria-label={t("colorPicker")}
                >
                  {colors.map((item) => {
                    const left = colorStock(item);
                    const on = Boolean(selected && item.name === selected.name);
                    return (
                      <button
                        key={item.name}
                        type="button"
                        role="option"
                        aria-selected={on}
                        aria-label={item.name}
                        className={`pd-dot${on ? " is-on" : ""}${left <= 0 ? " is-sold" : ""}`}
                        style={{ background: item.hex }}
                        title={
                          left <= 0
                            ? `${item.name} · ${t("sold")}`
                            : item.name
                        }
                        onClick={() => {
                          setColorName(item.name);
                          setColorPicked(true);
                          setPhoto(0);
                          setQty(1);
                        }}
                      />
                    );
                  })}
                </div>
              </div>
            )}

            {stock <= 0 ? (
              <>
                <button type="button" className="pd-sold" disabled>
                  {anyLeft && selected
                    ? `${selected.name} ${t("soldStatus")} — აირჩიე სხვა ფერი`
                    : t("soldStatus")}
                </button>
                <a className="pd-notify" href={notifyHref}>
                  შემატყობინე
                </a>
              </>
            ) : (
              <>
                <div className="pd-stepper">
                  <button
                    type="button"
                    onClick={() => setQty((n) => Math.max(1, n - 1))}
                  >
                    −
                  </button>
                  <span>{qty}</span>
                  <button
                    type="button"
                    onClick={() => setQty((n) => Math.min(maxQty, n + 1))}
                  >
                    +
                  </button>
                </div>
                <div className="pd-cta" ref={ctaRef}>
                  <button
                    type="button"
                    className="pd-buy-now"
                    onClick={() => add(true)}
                  >
                    ყიდვა
                  </button>
                  <button
                    type="button"
                    className="pd-add-cart"
                    onClick={() => add(false)}
                  >
                    დამატება
                  </button>
                </div>
                {inCart > 0 && (
                  <p className="pd-incart">
                    {t("inCart")}: {inCart} {t("pieces")}
                    {selected ? ` · ${selected.name}` : ""}
                  </p>
                )}
                {stock <= 3 && (
                  <p className="pd-low">
                    {t("left")} {stock}
                    {selected ? ` · ${selected.name}` : ""}
                  </p>
                )}
              </>
            )}

            <PaymentMarks />
            <p className="cart-ship-note">
              მიწოდება: {shippingNoteShortKa(rates)}. გარანტია ამ ეტაპზე არ არის.
            </p>
          </aside>
        </div>
      </div>

      {anyLeft && stock > 0 && bundleMate && bundleSale && (
        <section className="pd-together" aria-label="ერთად იაფია">
          <div className="pd-together-head">
            <h2>ერთად იაფია</h2>
            <label>
              <input
                type="checkbox"
                checked={bundleOn}
                onChange={(e) => setBundleOn(e.target.checked)}
              />
              დაამატე ნაკრები
            </label>
          </div>
          <div className="pd-together-row">
            <article>
              <img
                src={photos[0] || product.imageUrl}
                alt={productImageAlt(product)}
              />
              <div>
                <h3>{product.title}</h3>
                <p className={`pd-together-price${sale.onSale ? " is-sale" : ""}`}>
                  <strong>{formatGel(sale.final)}</strong>
                  {sale.onSale ? <s>{formatGel(sale.original)}</s> : null}
                </p>
              </div>
            </article>
            <span className="pd-plus" aria-hidden="true">
              +
            </span>
            <article className={!bundleOn ? "is-off" : ""}>
              <img
                src={bundleMate.imageUrl || ""}
                alt={productImageAlt(bundleMate)}
              />
              <div>
                <h3>{bundleMate.title}</h3>
                <p className={`pd-together-price${bundleSale.onSale ? " is-sale" : ""}`}>
                  <strong>{formatGel(bundleSale.final)}</strong>
                  {bundleSale.onSale ? <s>{formatGel(bundleSale.original)}</s> : null}
                </p>
              </div>
            </article>
            <div className="pd-together-sum">
              <span>ჯამი ({bundleOn ? 2 : 1})</span>
              <strong>{formatGel(bundleTotal)}</strong>
              {bundleOn && bundleWas > bundleTotal ? (
                <s>{formatGel(bundleWas)}</s>
              ) : null}
              {bundleOn && bundleDeal.extraPct > 0 && bundleWas > bundleTotal ? (
                <em className="pd-together-off">
                  ნაკრები −{bundleDeal.extraPct}%
                </em>
              ) : null}
              {stock > 0 && (
                <button
                  type="button"
                  className="pd-buy-now"
                  onClick={() => add(true, bundleOn)}
                >
                  ყიდვა
                </button>
              )}
            </div>
          </div>
        </section>
      )}

      <section className="pd-tabs">
        <div className="pd-tab-bar" role="tablist">
          {addons.length > 0 && (
            <button
              type="button"
              role="tab"
              aria-selected={tab === "accessories"}
              className={tab === "accessories" ? "is-on" : ""}
              onClick={() => setTab("accessories")}
            >
              აქსესუარები
            </button>
          )}
          <button
            type="button"
            role="tab"
            aria-selected={tab === "similar"}
            className={tab === "similar" ? "is-on" : ""}
            onClick={() => setTab("similar")}
          >
            მსგავსი
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "specs"}
            className={tab === "specs" ? "is-on" : ""}
            onClick={() => setTab("specs")}
          >
            მახასიათებლები
          </button>
        </div>

        {tab === "accessories" && addons.length > 0 && (
          <div className="pd-addons">
            <div className="pd-section-head">
              <h2>აქსესუარები</h2>
              <Link to="/category/accessories">მეტის ნახვა</Link>
            </div>
            <div className="pd-similar-grid">
              {addons.map((item) => (
                <ProductCard key={item._id} product={item} />
              ))}
            </div>
          </div>
        )}

        {tab === "similar" && (
          <div className="pd-similar">
            <div className="pd-section-head">
              <h2>მსგავსი პროდუქტები</h2>
              <Link to={categoryPath}>მეტის ნახვა</Link>
            </div>
            {similar.length === 0 ? (
              <p className="pd-empty">მსგავსი პროდუქტი ჯერ არ არის.</p>
            ) : (
              <div className="pd-similar-grid">
                {similar.map((item) => (
                  <ProductCard key={item._id} product={item} />
                ))}
              </div>
            )}
          </div>
        )}

        {tab === "specs" && (
          <div className="pd-specs">
            {groups.length === 0 && copy.intro ? (
              <p className="pd-desc">{copy.intro}</p>
            ) : null}
            {groups.map((group) => (
              <section key={group.title} className="pd-spec-block">
                <h3>{group.title}</h3>
                <dl className="pd-spec-table">
                  {group.items.map((row) => (
                    <div key={row.label}>
                      <dt>{row.label}</dt>
                      <dd>{row.value}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            ))}
            <section className="pd-spec-block">
              <h3>მიწოდება</h3>
              <p className="pd-desc" style={{ whiteSpace: "pre-line" }}>
                {`თბილისი — 10 ₾, შემდეგი სამუშაო დღე (15:00-მდე დადასტურება).
თბილისის შემოგარენი / პერიფერია — 15 ₾, 2–3 სამუშაო დღე.
რეგიონები / სოფლები — 15 ₾, 3–5 სამუშაო დღე.
მაღალმთიანი — 15 ₾, 5–7 სამუშაო დღე.
ვადები ითვლება შეკვეთის დადასტურებისა და გადახდის შემდეგ. ამ ეტაპზე გარანტია არ არის.`}
              </p>
            </section>
          </div>
        )}
      </section>

      {stock > 0 && (
        <div className={`pd-sticky${sticky ? " is-on" : ""}`} aria-hidden={!sticky}>
          <div className="pd-sticky-info">
            <strong>{product.title}</strong>
            <span>
              {formatGel(sale.final)}
              {selected ? ` · ${selected.name}` : ""}
            </span>
          </div>
          <div className="pd-sticky-cta">
            <button type="button" className="pd-buy-now" onClick={() => add(true)}>
              ყიდვა
            </button>
            <button type="button" className="pd-add-cart" onClick={() => add(false)}>
              დამატება
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/** Preview clamps to roughly gallery height; expand only when copy overflows. */
function ExpandableProductDesc({ text }: { text: string }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const clipRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLParagraphElement>(null);
  const [open, setOpen] = useState(false);
  const [clamped, setClamped] = useState(false);

  useEffect(() => {
    setOpen(false);
  }, [text]);

  useLayoutEffect(() => {
    const wrap = wrapRef.current;
    const clip = clipRef.current;
    const body = bodyRef.current;
    if (!wrap || !clip || !body) return;

    const apply = () => {
      const gallery = document.querySelector(".pd-gallery") as HTMLElement | null;
      const facts = wrap.closest(".pd-facts") as HTMLElement | null;
      const specs = facts?.querySelector(".pd-spec-table") as HTMLElement | null;
      const galleryH = gallery?.getBoundingClientRect().height || 0;
      const specsH = specs?.getBoundingClientRect().height || 0;
      const besideGallery = window.matchMedia("(min-width: 1101px)").matches;
      let preview = 176;
      if (besideGallery && galleryH > 0) {
        /* Leave room for the toggle + margins so facts+desc ≈ gallery. */
        preview = Math.round(galleryH - specsH - 48);
        preview = Math.max(120, Math.min(280, preview));
      } else {
        preview = Math.min(200, Math.max(140, Math.round(window.innerHeight * 0.22)));
      }

      const full = body.scrollHeight;
      const needs = full > preview + 6;
      setClamped(needs);

      if (!needs) {
        clip.style.maxHeight = "none";
        return;
      }
      clip.style.maxHeight = open ? `${full}px` : `${preview}px`;
    };

    apply();
    const ro = new ResizeObserver(apply);
    ro.observe(body);
    const gallery = document.querySelector(".pd-gallery");
    if (gallery) ro.observe(gallery);
    window.addEventListener("resize", apply);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", apply);
    };
  }, [text, open]);

  return (
    <div
      ref={wrapRef}
      className={`pd-desc-wrap${clamped ? " is-clamped" : ""}${open ? " is-open" : ""}`}
    >
      <div ref={clipRef} className="pd-desc-clip">
        <p ref={bodyRef} className="pd-desc">
          {text}
        </p>
      </div>
      {clamped ? (
        <button
          type="button"
          className="pd-desc-more"
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
        >
          {open ? "ნაკლების ნახვა" : "მეტის ნახვა"}
        </button>
      ) : null}
    </div>
  );
}

type GallerySlide =
  | { kind: "image"; url: string }
  | { kind: "video"; id: string; embed: string; playEmbed: string; thumb: string };

function ProductPhotos({
  productId,
  title,
  photos,
  youtubeUrl,
  active,
  onSelect,
  soldLabel,
}: {
  productId: string;
  title: string;
  photos: string[];
  youtubeUrl?: string;
  active: number;
  onSelect: (index: number) => void;
  soldLabel?: string;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const lightboxStageRef = useRef<HTMLDivElement>(null);
  /* axis: null until locked; "x" = swipe slides; "y" = page scroll (never capture). */
  const drag = useRef({
    x: 0,
    y: 0,
    moved: false,
    down: false,
    axis: null as null | "x" | "y",
    lastX: 0,
    lastT: 0,
    velocity: 0,
  });
  const snapTimer = useRef<number | null>(null);
  const [open, setOpen] = useState(false);
  /** Lightbox image scale — open at 1; Ctrl+wheel / +/- / click clamp to 1.25. */
  const [zoom, setZoom] = useState(1);
  const [dragX, setDragX] = useState(0);
  const [grabbing, setGrabbing] = useState(false);
  /** Short CSS snap after finger lift — not during live drag. */
  const [snapping, setSnapping] = useState(false);
  /** Gallery pinch zoom (image frame), separate from lightbox Ctrl+wheel cap. */
  const [stageScale, setStageScale] = useState(1);
  const [stagePan, setStagePan] = useState({ x: 0, y: 0 });
  const [stageOrigin, setStageOrigin] = useState({ x: 50, y: 50 });
  const [pinching, setPinching] = useState(false);
  const [zoomSnapping, setZoomSnapping] = useState(false);
  const [lightboxOrigin, setLightboxOrigin] = useState({ x: 50, y: 50 });
  const ZOOM_MIN = 1;
  /** Ctrl+wheel / keyboard / click — keep RSLS-118 mild cap. */
  const ZOOM_MAX = 1.25;
  /** Two-finger pinch on gallery (and lightbox) — phone-scale of the shot. */
  const PINCH_MAX = 2.5;
  const PINCH_SNAP = 1.03;
  /** Earlier than old 8px so horizontal intent locks without a stuck dead-zone. */
  const AXIS_LOCK_PX = 4;
  /** Commit next/prev slide once past this (or velocity). */
  const COMMIT_PX = 48;
  const COMMIT_RATIO = 0.16;
  const VELOCITY_COMMIT = 0.55; /* px/ms */
  const SNAP_MS = 180;
  const clampZoom = (z: number) =>
    Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Number(z.toFixed(2))));
  const clampPinch = (z: number) =>
    Math.min(PINCH_MAX, Math.max(ZOOM_MIN, Number(z.toFixed(3))));

  const stageScaleRef = useRef(1);
  const stagePanRef = useRef({ x: 0, y: 0 });
  const zoomRef = useRef(1);
  const pinch = useRef({
    active: false,
    startDist: 0,
    startScale: 1,
  });
  const lightboxPinch = useRef({
    active: false,
    startDist: 0,
    startScale: 1,
  });
  const panZoom = useRef({
    active: false,
    startX: 0,
    startY: 0,
    baseX: 0,
    baseY: 0,
  });

  useEffect(() => {
    stageScaleRef.current = stageScale;
  }, [stageScale]);
  useEffect(() => {
    stagePanRef.current = stagePan;
  }, [stagePan]);
  useEffect(() => {
    zoomRef.current = zoom;
  }, [zoom]);

  const touchDist = (a: Touch, b: Touch) =>
    Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
  const touchMid = (a: Touch, b: Touch) => ({
    x: (a.clientX + b.clientX) / 2,
    y: (a.clientY + b.clientY) / 2,
  });
  const originFromMid = (
    el: HTMLElement,
    mid: { x: number; y: number },
  ) => {
    const rect = el.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) return { x: 50, y: 50 };
    return {
      x: Math.max(0, Math.min(100, ((mid.x - rect.left) / rect.width) * 100)),
      y: Math.max(0, Math.min(100, ((mid.y - rect.top) / rect.height) * 100)),
    };
  };
  const clampStagePan = (x: number, y: number, scale: number) => {
    if (scale <= 1) return { x: 0, y: 0 };
    const w = stageRef.current?.offsetWidth || 320;
    const h = stageRef.current?.offsetHeight || 320;
    const maxX = ((scale - 1) * w) / 2 + 8;
    const maxY = ((scale - 1) * h) / 2 + 8;
    return {
      x: Math.max(-maxX, Math.min(maxX, x)),
      y: Math.max(-maxY, Math.min(maxY, y)),
    };
  };
  const resetStageZoom = (opts?: { animate?: boolean }) => {
    pinch.current.active = false;
    panZoom.current.active = false;
    setPinching(false);
    if (opts?.animate && stageScaleRef.current > 1) {
      setZoomSnapping(true);
      setStageScale(1);
      setStagePan({ x: 0, y: 0 });
      window.setTimeout(() => {
        setZoomSnapping(false);
        setStageOrigin({ x: 50, y: 50 });
      }, SNAP_MS);
      return;
    }
    setZoomSnapping(false);
    setStageScale(1);
    setStagePan({ x: 0, y: 0 });
    setStageOrigin({ x: 50, y: 50 });
  };

  const slides = useMemo((): GallerySlide[] => {
    const list: GallerySlide[] = photos
      .map((url) => String(url || "").trim())
      .filter(Boolean)
      .map((url) => ({ kind: "image" as const, url }));
    const id = extractYoutubeId(youtubeUrl || "");
    const embed = id ? toYoutubeEmbedUrl(id) : null;
    const playEmbed = id ? toYoutubeLightboxEmbedUrl(id) : null;
    const thumb = id ? youtubeThumbUrl(id) : null;
    if (id && embed && playEmbed && thumb) {
      list.push({ kind: "video", id, embed, playEmbed, thumb });
    }
    return list;
  }, [photos, youtubeUrl]);

  const count = slides.length;
  const index = count === 0 ? 0 : Math.min(active, count - 1);
  const current = slides[index];
  const isVideo = current?.kind === "video";
  const currentImage = current?.kind === "image" ? current.url : null;
  const multi = count > 1;
  const lightboxVideo = open && current?.kind === "video" ? current : null;
  const lightboxImage = open && current?.kind === "image" ? current.url : null;

  const go = (dir: number) => {
    if (count < 2) return;
    setZoom(1);
    setLightboxOrigin({ x: 50, y: 50 });
    resetStageZoom();
    onSelect((index + dir + count) % count);
  };

  const slideThumbs = (dir: number) => {
    scroller.current?.scrollBy({ left: dir * 140, behavior: "smooth" });
  };

  const clearSnapTimer = () => {
    if (snapTimer.current != null) {
      window.clearTimeout(snapTimer.current);
      snapTimer.current = null;
    }
  };

  const resetDragTracking = () => {
    drag.current = {
      x: 0,
      y: 0,
      moved: false,
      down: false,
      axis: null,
      lastX: 0,
      lastT: 0,
      velocity: 0,
    };
    setGrabbing(false);
  };

  useEffect(() => () => clearSnapTimer(), []);

  /* Reset gallery pinch when the active slide changes (thumbs / nav). */
  useEffect(() => {
    resetStageZoom();
  }, [index]);

  /* Non-passive touch / iOS gesture listeners: pinch the frame, block page text zoom. */
  useEffect(() => {
    const el = stageRef.current;
    if (!el || isVideo) return;

    const endPinch = () => {
      if (!pinch.current.active) return;
      pinch.current.active = false;
      setPinching(false);
      const live = stageScaleRef.current;
      if (live <= PINCH_SNAP) {
        resetStageZoom({ animate: true });
        return;
      }
      setStageScale(clampPinch(live));
    };

    const onTouchStart = (event: TouchEvent) => {
      if (event.touches.length < 2) return;
      event.preventDefault();
      resetDragTracking();
      setDragX(0);
      setSnapping(false);
      panZoom.current.active = false;
      const a = event.touches[0];
      const b = event.touches[1];
      const mid = touchMid(a, b);
      setStageOrigin(originFromMid(el, mid));
      pinch.current = {
        active: true,
        startDist: Math.max(8, touchDist(a, b)),
        startScale: stageScaleRef.current,
      };
      setPinching(true);
      setZoomSnapping(false);
    };

    const onTouchMove = (event: TouchEvent) => {
      if (!pinch.current.active || event.touches.length < 2) return;
      event.preventDefault();
      const a = event.touches[0];
      const b = event.touches[1];
      const ratio = touchDist(a, b) / pinch.current.startDist;
      const next = clampPinch(pinch.current.startScale * ratio);
      setStageScale(next);
      if (next <= 1) {
        setStagePan({ x: 0, y: 0 });
      } else {
        setStagePan((pan) => clampStagePan(pan.x, pan.y, next));
      }
    };

    const onTouchEnd = (event: TouchEvent) => {
      if (event.touches.length < 2) endPinch();
    };

    const blockSafariGesture = (event: Event) => {
      event.preventDefault();
    };

    el.addEventListener("touchstart", onTouchStart, { passive: false });
    el.addEventListener("touchmove", onTouchMove, { passive: false });
    el.addEventListener("touchend", onTouchEnd);
    el.addEventListener("touchcancel", onTouchEnd);
    el.addEventListener("gesturestart", blockSafariGesture);
    el.addEventListener("gesturechange", blockSafariGesture);
    el.addEventListener("gestureend", blockSafariGesture);
    return () => {
      el.removeEventListener("touchstart", onTouchStart);
      el.removeEventListener("touchmove", onTouchMove);
      el.removeEventListener("touchend", onTouchEnd);
      el.removeEventListener("touchcancel", onTouchEnd);
      el.removeEventListener("gesturestart", blockSafariGesture);
      el.removeEventListener("gesturechange", blockSafariGesture);
      el.removeEventListener("gestureend", blockSafariGesture);
    };
  }, [isVideo, currentImage]);

  /* Lightbox pinch — same idea; Ctrl+wheel still capped at ZOOM_MAX separately. */
  useEffect(() => {
    if (!open || !lightboxImage) return;
    const el = lightboxStageRef.current;
    if (!el) return;

    const endPinch = () => {
      if (!lightboxPinch.current.active) return;
      lightboxPinch.current.active = false;
      const live = zoomRef.current;
      if (live <= PINCH_SNAP) {
        setZoom(1);
        setLightboxOrigin({ x: 50, y: 50 });
        return;
      }
      setZoom(clampPinch(live));
    };

    const onTouchStart = (event: TouchEvent) => {
      if (event.touches.length < 2) return;
      event.preventDefault();
      const a = event.touches[0];
      const b = event.touches[1];
      setLightboxOrigin(originFromMid(el, touchMid(a, b)));
      lightboxPinch.current = {
        active: true,
        startDist: Math.max(8, touchDist(a, b)),
        startScale: zoomRef.current,
      };
    };

    const onTouchMove = (event: TouchEvent) => {
      if (!lightboxPinch.current.active || event.touches.length < 2) return;
      event.preventDefault();
      const ratio =
        touchDist(event.touches[0], event.touches[1]) /
        lightboxPinch.current.startDist;
      setZoom(clampPinch(lightboxPinch.current.startScale * ratio));
    };

    const onTouchEnd = (event: TouchEvent) => {
      if (event.touches.length < 2) endPinch();
    };

    const blockSafariGesture = (event: Event) => {
      event.preventDefault();
    };

    el.addEventListener("touchstart", onTouchStart, { passive: false });
    el.addEventListener("touchmove", onTouchMove, { passive: false });
    el.addEventListener("touchend", onTouchEnd);
    el.addEventListener("touchcancel", onTouchEnd);
    el.addEventListener("gesturestart", blockSafariGesture);
    el.addEventListener("gesturechange", blockSafariGesture);
    el.addEventListener("gestureend", blockSafariGesture);
    return () => {
      el.removeEventListener("touchstart", onTouchStart);
      el.removeEventListener("touchmove", onTouchMove);
      el.removeEventListener("touchend", onTouchEnd);
      el.removeEventListener("touchcancel", onTouchEnd);
      el.removeEventListener("gesturestart", blockSafariGesture);
      el.removeEventListener("gesturechange", blockSafariGesture);
      el.removeEventListener("gestureend", blockSafariGesture);
    };
  }, [open, lightboxImage, index]);

  const endDrag = (clientX: number, opts?: { openOnTap?: boolean }) => {
    if (panZoom.current.active) {
      panZoom.current.active = false;
      setGrabbing(false);
      setStagePan((pan) =>
        clampStagePan(pan.x, pan.y, stageScaleRef.current),
      );
      return;
    }
    if (!drag.current.down) return;
    const dx = clientX - drag.current.x;
    const moved = drag.current.moved;
    const axis = drag.current.axis;
    const velocity = drag.current.velocity;
    const openOnTap = opts?.openOnTap !== false;
    resetDragTracking();
    /* Vertical pans must never open lightbox or steal the gesture. */
    if (axis === "y") {
      setDragX(0);
      setSnapping(false);
      return;
    }
    if (moved && axis === "x" && multi) {
      const width = stageRef.current?.offsetWidth || 320;
      const commitAt = Math.max(COMMIT_PX, width * COMMIT_RATIO);
      const commit =
        Math.abs(dx) >= commitAt || Math.abs(velocity) >= VELOCITY_COMMIT;
      if (commit) {
        const dir = dx < 0 || (dx === 0 && velocity < 0) ? 1 : -1;
        const target = dir > 0 ? -width : width;
        clearSnapTimer();
        setSnapping(true);
        setDragX(target);
        snapTimer.current = window.setTimeout(() => {
          snapTimer.current = null;
          go(dir);
          /* Instant reset under the new slide — no reverse fly-back. */
          setSnapping(false);
          setDragX(0);
        }, SNAP_MS);
        return;
      }
      /* Cancel: spring back to center. */
      clearSnapTimer();
      setSnapping(true);
      setDragX(0);
      snapTimer.current = window.setTimeout(() => {
        snapTimer.current = null;
        setSnapping(false);
      }, SNAP_MS);
      return;
    }
    setDragX(0);
    setSnapping(false);
    /* Tap-to-lightbox only at scale 1 — zoomed stage keeps the shot in-app. */
    if (
      openOnTap &&
      !moved &&
      axis !== "x" &&
      current &&
      stageScaleRef.current <= 1
    ) {
      setOpen(true);
    }
  };

  useEffect(() => {
    if (!open) {
      setZoom(1);
      setLightboxOrigin({ x: 50, y: 50 });
      return;
    }
    /* Opening lightbox: drop in-gallery pinch so close returns a calm stage. */
    resetStageZoom();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
      if (event.key === "ArrowLeft") go(-1);
      if (event.key === "ArrowRight") go(1);
      if (!lightboxImage) return;
      if (event.key === "+" || event.key === "=") {
        setZoom((z) => clampZoom(z + 0.05));
        setLightboxOrigin({ x: 50, y: 50 });
      }
      if (event.key === "-" || event.key === "_") {
        setZoom((z) => clampZoom(z - 0.05));
        setLightboxOrigin({ x: 50, y: 50 });
      }
    };
    const onWheel = (event: WheelEvent) => {
      if (!lightboxImage) return;
      /* Plain wheel: no image zoom (prefer page scroll / no-op under overflow:hidden). */
      if (!(event.ctrlKey || event.metaKey)) return;
      /* Ctrl/Cmd+wheel: zoom the lightbox image only — block browser page zoom. */
      event.preventDefault();
      const delta = event.deltaY < 0 ? 0.05 : -0.05;
      setLightboxOrigin({ x: 50, y: 50 });
      setZoom((z) => clampZoom(z + delta));
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      document.body.style.overflow = prev || "";
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("wheel", onWheel);
    };
  }, [open, index, count, lightboxImage]);

  const stageZoomed = stageScale > 1 || pinching;
  const slideTransform = stageZoomed
    ? `translate3d(${Math.round(stagePan.x)}px,${Math.round(stagePan.y)}px,0) scale(${stageScale})`
    : dragX !== 0
      ? `translate3d(${Math.round(dragX)}px,0,0)`
      : stageScale !== 1
        ? `scale(${stageScale})`
        : undefined;
  const slideOrigin = `${stageOrigin.x}% ${stageOrigin.y}%`;

  return (
    <div className="pd-gallery">
      <div
        ref={stageRef}
        className={`pd-photo${isVideo ? " is-video" : ""}${grabbing ? " is-grabbing" : ""}${snapping || zoomSnapping ? " is-snapping" : ""}${stageZoomed ? " is-zoomed" : ""}${pinching ? " is-pinching" : ""}`}
        role="button"
        tabIndex={0}
        aria-label={
          isVideo
            ? "ვიდეოს გადიდება და დაკვრა. გადაადგილე ან გაიყვანე სხვა სლაიდზე."
            : "სურათის გადიდება. ორი თითით გაადიდე; გადაადგილე ან გაიყვანე სხვა ფოტოზე."
        }
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            if (current) setOpen(true);
          }
        }}
        onPointerDown={(event) => {
          if (
            event.button !== 0 ||
            (event.target as HTMLElement).closest(".pd-photo-nav, .fav-heart") ||
            snapping ||
            pinching
          ) {
            return;
          }
          clearSnapTimer();
          setSnapping(false);
          /* Zoomed: one-finger pan of the shot (not slide swipe / page scroll). */
          if (stageScaleRef.current > 1) {
            panZoom.current = {
              active: true,
              startX: event.clientX,
              startY: event.clientY,
              baseX: stagePanRef.current.x,
              baseY: stagePanRef.current.y,
            };
            drag.current.down = false;
            setGrabbing(true);
            try {
              event.currentTarget.setPointerCapture(event.pointerId);
            } catch {
              /* ignore */
            }
            return;
          }
          const now = performance.now();
          drag.current = {
            x: event.clientX,
            y: event.clientY,
            moved: false,
            down: true,
            axis: null,
            lastX: event.clientX,
            lastT: now,
            velocity: 0,
          };
        }}
        onPointerMove={(event) => {
          if (panZoom.current.active && stageScaleRef.current > 1) {
            const dx = event.clientX - panZoom.current.startX;
            const dy = event.clientY - panZoom.current.startY;
            setStagePan(
              clampStagePan(
                panZoom.current.baseX + dx,
                panZoom.current.baseY + dy,
                stageScaleRef.current,
              ),
            );
            return;
          }
          if (!drag.current.down || drag.current.axis === "y") return;
          const dx = event.clientX - drag.current.x;
          const dy = event.clientY - drag.current.y;
          const now = performance.now();
          const dt = Math.max(1, now - drag.current.lastT);
          drag.current.velocity = (event.clientX - drag.current.lastX) / dt;
          drag.current.lastX = event.clientX;
          drag.current.lastT = now;
          if (drag.current.axis === null) {
            if (Math.abs(dx) < AXIS_LOCK_PX && Math.abs(dy) < AXIS_LOCK_PX) {
              return;
            }
            /* Dominant vertical → release for native page scroll (touch-action: pan-y). */
            if (Math.abs(dy) >= Math.abs(dx)) {
              drag.current.axis = "y";
              drag.current.down = false;
              setGrabbing(false);
              setDragX(0);
              return;
            }
            drag.current.axis = "x";
            drag.current.moved = true;
            setGrabbing(true);
            setSnapping(false);
            /* Capture only after horizontal intent — never on vertical pans. */
            try {
              event.currentTarget.setPointerCapture(event.pointerId);
            } catch {
              /* ignore: capture unsupported / already released */
            }
          }
          if (drag.current.axis === "x") {
            /* 1:1 finger follow (no 0.35 dead rubber-band). Soft clamp past stage. */
            const width = stageRef.current?.offsetWidth || 320;
            const max = width * 1.05;
            const next = Math.max(-max, Math.min(max, dx));
            setDragX(next);
          }
        }}
        onPointerUp={(event) => {
          endDrag(event.clientX, { openOnTap: true });
        }}
        onPointerCancel={() => {
          /* Browser took the gesture (scroll) — do not open lightbox. */
          endDrag(drag.current.x, { openOnTap: false });
        }}
      >
        <FavoriteHeart variant="pdp" productId={productId} />
        {soldLabel ? (
          <span className="pd-sold-badge" role="status">
            {soldLabel}
          </span>
        ) : null}
        {multi && (
          <button
            type="button"
            className="pd-photo-nav prev"
            onClick={() => go(-1)}
            aria-label="წინა სურათი"
          >
            ‹
          </button>
        )}
        {isVideo && current?.kind === "video" ? (
          <div
            className="pd-video-preview"
            style={{ transform: slideTransform }}
          >
            {/* Stage stays preview-only; real YouTube iframe mounts in the lightbox. */}
            <img
              src={current.thumb}
              alt={`${title} — ვიდეო`}
              draggable={false}
            />
            <span className="pd-video-play" aria-hidden="true">
              <span className="pd-video-play-tri" />
            </span>
          </div>
        ) : currentImage ? (
          <img
            src={optimizedImage(currentImage, 900)}
            alt={productImageAlt({ title })}
            draggable={false}
            style={{
              transform: slideTransform,
              transformOrigin: slideOrigin,
            }}
          />
        ) : (
          <span style={{ fontSize: "3rem" }}>🕹️</span>
        )}
        {multi && (
          <button
            type="button"
            className="pd-photo-nav next"
            onClick={() => go(1)}
            aria-label="შემდეგი სურათი"
          >
            ›
          </button>
        )}
      </div>
      {multi && (
        <div className="pd-thumbs-row">
          <button
            type="button"
            className="pd-thumbs-nav"
            onClick={() => slideThumbs(-1)}
            aria-label="სურათები მარცხნივ"
          >
            ‹
          </button>
          <div className="pd-thumbs" ref={scroller}>
            {slides.map((slide, item) =>
              slide.kind === "video" ? (
                <button
                  key={`yt-${slide.id}`}
                  type="button"
                  className={`pd-thumb-video${item === index ? " is-on" : ""}`}
                  onMouseEnter={() => onSelect(item)}
                  onFocus={() => onSelect(item)}
                  onClick={() => onSelect(item)}
                  aria-label={`${title} — ვიდეო`}
                >
                  <img src={slide.thumb} alt={`${title} — ვიდეო | RetroBit`} />
                  <span className="pd-thumb-play" aria-hidden="true" />
                </button>
              ) : (
                <button
                  key={slide.url}
                  type="button"
                  className={item === index ? "is-on" : ""}
                  onMouseEnter={() => onSelect(item)}
                  onFocus={() => onSelect(item)}
                  onClick={() => onSelect(item)}
                  aria-label={`${title} — ფოტო ${item + 1}`}
                >
                  <img
                    src={slide.url}
                    alt={`${title} — ფოტო ${item + 1} | RetroBit`}
                  />
                </button>
              ),
            )}
          </div>
          <button
            type="button"
            className="pd-thumbs-nav"
            onClick={() => slideThumbs(1)}
            aria-label="სურათები მარჯვნივ"
          >
            ›
          </button>
        </div>
      )}

      {open &&
        (lightboxImage || lightboxVideo) &&
        createPortal(
          <div
            className={`pd-lightbox${lightboxVideo ? " is-video" : ""}`}
            role="dialog"
            aria-modal="true"
            aria-label={lightboxVideo ? "გადიდებული ვიდეო" : "გადიდებული სურათი"}
          >
            <button
              type="button"
              className="pd-lightbox-dim"
              aria-label="დახურვა"
              onClick={() => setOpen(false)}
            />
            <button
              type="button"
              className="pd-lightbox-close"
              onClick={() => setOpen(false)}
              aria-label="დახურვა"
            >
              ×
            </button>
            {multi && (
              <button
                type="button"
                className="pd-lightbox-nav prev"
                onClick={() => go(-1)}
                aria-label="წინა სურათი"
              >
                ‹
              </button>
            )}
            {lightboxVideo ? (
              <div className="pd-lightbox-video" key={lightboxVideo.playEmbed}>
                <iframe
                  title={`${title} — YouTube`}
                  src={lightboxVideo.playEmbed}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                />
              </div>
            ) : lightboxImage ? (
              <div
                ref={lightboxStageRef}
                className={`pd-lightbox-stage${zoom > 1 ? " is-zoomed" : ""}`}
              >
                <img
                  src={lightboxImage}
                  alt={productImageAlt({ title })}
                  className={zoom > 1 ? "is-zoomed" : ""}
                  style={{
                    transform: `scale(${zoom})`,
                    transformOrigin: `${lightboxOrigin.x}% ${lightboxOrigin.y}%`,
                  }}
                  onClick={(event) => {
                    event.stopPropagation();
                    /* Mild toggle only — never jump past ZOOM_MAX (Ctrl+wheel is primary). */
                    setLightboxOrigin({ x: 50, y: 50 });
                    setZoom((z) => (z > ZOOM_MIN ? ZOOM_MIN : ZOOM_MAX));
                  }}
                />
              </div>
            ) : null}
            {multi && (
              <button
                type="button"
                className="pd-lightbox-nav next"
                onClick={() => go(1)}
                aria-label="შემდეგი სურათი"
              >
                ›
              </button>
            )}
            {multi && (
              <div className="pd-lightbox-thumbs">
                {slides.map((slide, item) =>
                  slide.kind === "video" ? (
                    <button
                      key={`yt-${slide.id}`}
                      type="button"
                      className={`pd-thumb-video${item === index ? " is-on" : ""}`}
                      onMouseEnter={() => onSelect(item)}
                      onClick={() => onSelect(item)}
                      aria-label={`${title} — ვიდეო`}
                    >
                      <img src={slide.thumb} alt="" />
                      <span className="pd-thumb-play" aria-hidden="true" />
                    </button>
                  ) : (
                    <button
                      key={slide.url}
                      type="button"
                      className={item === index ? "is-on" : ""}
                      onMouseEnter={() => onSelect(item)}
                      onClick={() => onSelect(item)}
                    >
                      <img src={slide.url} alt="" />
                    </button>
                  ),
                )}
              </div>
            )}
          </div>,
          document.body,
        )}
    </div>
  );
}
