import { useEffect, useMemo, useRef, useState } from "react";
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
  pickColor,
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

type ShopTab = "accessories" | "similar" | "specs";

export default function ProductDetail() {
  const { slugId = "" } = useParams<{ slugId: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { cart, addToCart, closeCartDrawer } = useCart();
  const { t } = useLang();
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
        setColorName(productColors(data)[0]?.name || "");
        trackRecentlyViewed(data);
        setLoading(false);
        getProducts()
          .then((list) => {
            if (cancelled) return;
            const nextAddons = suggestAddons(data, list, 8);
            const nextSimilar = suggestSimilar(data, list, 8);
            setAddons(nextAddons);
            setSimilar(nextSimilar);
            setTab(nextAddons.length ? "accessories" : "similar");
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
  const selected = pickColor(product, colorName);
  const stock = availableStock(product, colorName);
  const anyLeft = totalStock(product) > 0;
  const line = withSelectedColor(product, colorName);
  const sale = getSalePrice(line);
  const inCart =
    cart.find((item) => cartLineKey(item) === cartLineKey(line))?.quantity ?? 0;
  const maxQty = Math.max(1, stock);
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
    addToCart(line, qty, { drawer: !goCheckout });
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
          productId={String(product._id)}
          title={product.title}
          photos={photos}
          youtubeUrl={product.youtubeUrl}
          active={photo}
          onSelect={setPhoto}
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
            {copy.intro ? <p className="pd-desc">{copy.intro}</p> : null}
            {!facts.length && !copy.intro ? (
              <p className="pd-desc">{product.description}</p>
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
              <p className="pd-out">{t("soldStatus")}</p>
            )}

            <div className="pd-trust">
              <span className={stock > 0 ? "is-in" : "is-out"}>
                {stock > 0 ? "მარაგშია" : t("soldStatus")}
              </span>
              <span>თბილისი</span>
            </div>

            {colors.length > 1 && (
              <div className="pd-colors">
                <p className="pd-color-label">
                  {t("colorLabel")}:{" "}
                  <strong>{selected?.name || "—"}</strong>
                </p>
                <div
                  className="pd-dots"
                  role="listbox"
                  aria-label={t("colorPicker")}
                >
                  {colors.map((item) => {
                    const left = colorStock(item);
                    const on = item.name === selected?.name;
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
              მიწოდება: თბილისი 10 ₾ (შემდეგი სამუშაო დღე, 15:00-მდე) · სხვა
              ზონები 15 ₾. გარანტია ამ ეტაპზე არ არის.
            </p>
          </aside>
        </div>
      </div>

      {bundleMate && bundleSale && (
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
}: {
  productId: string;
  title: string;
  photos: string[];
  youtubeUrl?: string;
  active: number;
  onSelect: (index: number) => void;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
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
  /** Lightbox image scale only — open at 1; Ctrl+wheel clamps to 1.25. */
  const [zoom, setZoom] = useState(1);
  const [dragX, setDragX] = useState(0);
  const [grabbing, setGrabbing] = useState(false);
  /** Short CSS snap after finger lift — not during live drag. */
  const [snapping, setSnapping] = useState(false);
  const ZOOM_MIN = 1;
  const ZOOM_MAX = 1.25;
  /** Earlier than old 8px so horizontal intent locks without a stuck dead-zone. */
  const AXIS_LOCK_PX = 4;
  /** Commit next/prev slide once past this (or velocity). */
  const COMMIT_PX = 48;
  const COMMIT_RATIO = 0.16;
  const VELOCITY_COMMIT = 0.55; /* px/ms */
  const SNAP_MS = 180;
  const clampZoom = (z: number) =>
    Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Number(z.toFixed(2))));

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

  const endDrag = (clientX: number, opts?: { openOnTap?: boolean }) => {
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
    if (openOnTap && !moved && axis !== "x" && current) setOpen(true);
  };

  useEffect(() => {
    if (!open) {
      setZoom(1);
      return;
    }
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
      if (event.key === "ArrowLeft") go(-1);
      if (event.key === "ArrowRight") go(1);
      if (!lightboxImage) return;
      if (event.key === "+" || event.key === "=") {
        setZoom((z) => clampZoom(z + 0.05));
      }
      if (event.key === "-" || event.key === "_") {
        setZoom((z) => clampZoom(z - 0.05));
      }
    };
    const onWheel = (event: WheelEvent) => {
      if (!lightboxImage) return;
      /* Plain wheel: no image zoom (prefer page scroll / no-op under overflow:hidden). */
      if (!(event.ctrlKey || event.metaKey)) return;
      /* Ctrl/Cmd+wheel: zoom the lightbox image only — block browser page zoom. */
      event.preventDefault();
      const delta = event.deltaY < 0 ? 0.05 : -0.05;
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

  const slideTransform =
    dragX !== 0 ? `translate3d(${Math.round(dragX)}px,0,0)` : undefined;

  return (
    <div className="pd-gallery">
      <div
        ref={stageRef}
        className={`pd-photo${isVideo ? " is-video" : ""}${grabbing ? " is-grabbing" : ""}${snapping ? " is-snapping" : ""}`}
        role="button"
        tabIndex={0}
        aria-label={
          isVideo
            ? "ვიდეოს გადიდება და დაკვრა. გადაადგილე ან გაიყვანე სხვა სლაიდზე."
            : "სურათის გადიდება. გადაადგილე ან გაიყვანე სხვა ფოტოზე."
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
            snapping
          ) {
            return;
          }
          clearSnapTimer();
          setSnapping(false);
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
            style={{ transform: slideTransform }}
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
              <div className="pd-lightbox-stage">
                <img
                  src={lightboxImage}
                  alt={productImageAlt({ title })}
                  className={zoom > 1 ? "is-zoomed" : ""}
                  style={{ transform: `scale(${zoom})` }}
                  onClick={(event) => {
                    event.stopPropagation();
                    /* Mild toggle only — never jump past ZOOM_MAX (Ctrl+wheel is primary). */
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
