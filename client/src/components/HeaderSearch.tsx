import {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import type { IProduct } from "../types";
import { useLang } from "../i18n/LanguageContext";
import {
  getProducts,
  peekProducts,
  subscribeProducts,
} from "../services/productService";
import { productPath } from "../seo/productUrl";
import { formatGel, getSalePrice } from "../utils/pricing";
import { platformsLabel } from "../utils/productPlatforms";
import { productPhotos } from "../utils/productColors";
import { isSold } from "../utils/productAvailability";
import { optimizedImage } from "../utils/optimizedImage";
import {
  matchSuggestions,
  normalizeSearch,
  SUGGEST_DEBOUNCE_MS,
  SUGGEST_MIN_CHARS,
} from "../utils/searchSuggest";

export default function HeaderSearch() {
  const { t } = useLang();
  const navigate = useNavigate();
  const location = useLocation();
  const listId = useId();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  const [catalog, setCatalog] = useState<IProduct[]>(() => peekProducts() || []);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [panelTop, setPanelTop] = useState(0);

  useEffect(() => {
    const unsub = subscribeProducts(setCatalog);
    const cached = peekProducts();
    if (cached?.length) setCatalog(cached);
    void getProducts()
      .then((list) => setCatalog(list))
      .catch(() => undefined);
    return unsub;
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < SUGGEST_MIN_CHARS) {
      setDebounced("");
      setOpen(false);
      setActive(-1);
      return;
    }
    const id = window.setTimeout(() => {
      setDebounced(trimmed);
      setOpen(true);
      setActive(-1);
    }, SUGGEST_DEBOUNCE_MS);
    return () => window.clearTimeout(id);
  }, [query]);

  useEffect(() => {
    setOpen(false);
    setActive(-1);
  }, [location.pathname, location.search]);

  const matches = useMemo(
    () => matchSuggestions(catalog, debounced),
    [catalog, debounced],
  );

  const trimmed = query.trim();
  const ready =
    trimmed.length >= SUGGEST_MIN_CHARS &&
    normalizeSearch(debounced) === normalizeSearch(trimmed);
  const show = open && ready;

  useLayoutEffect(() => {
    if (!show) return;
    const place = () => {
      const rect = inputRef.current?.getBoundingClientRect();
      if (rect) setPanelTop(Math.round(rect.bottom + 6));
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [show, matches.length]);

  const goResults = () => {
    const q = query.trim();
    setOpen(false);
    setActive(-1);
    if (q) navigate(`/?search=${encodeURIComponent(q)}`);
    else navigate("/");
  };

  const goProduct = (product: IProduct) => {
    setOpen(false);
    setActive(-1);
    navigate(productPath(product));
  };

  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (rootRef.current?.contains(target)) return;
      setOpen(false);
      setActive(-1);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, []);

  useEffect(() => {
    if (!show || active < 0) return;
    const node = document.getElementById(`${listId}-opt-${active}`);
    node?.scrollIntoView({ block: "nearest" });
  }, [active, show, listId]);

  const seeAllIndex = matches.length;

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape") {
      if (show) {
        event.preventDefault();
        event.stopPropagation();
        setOpen(false);
        setActive(-1);
      }
      return;
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (trimmed.length < SUGGEST_MIN_CHARS) return;
      event.preventDefault();
      if (!open && ready) setOpen(true);
      const count = matches.length + 1;
      if (count <= 0) return;
      setOpen(true);
      setActive((current) => {
        if (event.key === "ArrowDown") {
          if (current < 0) return 0;
          return (current + 1) % count;
        }
        if (current < 0) return count - 1;
        return (current - 1 + count) % count;
      });
      return;
    }
    if (event.key === "Enter") {
      if (show && active >= 0 && active < matches.length) {
        event.preventDefault();
        const product = matches[active];
        if (product) goProduct(product);
        return;
      }
      event.preventDefault();
      goResults();
    }
  };

  const labelFor = (product: IProduct) =>
    platformsLabel(product) || product.category || "";

  return (
    <div className="search-box-wrapper" ref={rootRef}>
      <form
        className="search-form"
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          goResults();
        }}
      >
        <button type="submit" className="search-submit" aria-label={t("search")}>
          🔍
        </button>
        <input
          ref={inputRef}
          id="site-search"
          name="q"
          type="search"
          autoComplete="off"
          placeholder={t("search")}
          value={query}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={show}
          aria-controls={listId}
          aria-activedescendant={
            show && active >= 0 ? `${listId}-opt-${active}` : undefined
          }
          onChange={(event) => setQuery(event.target.value)}
          onFocus={() => {
            if (query.trim().length >= SUGGEST_MIN_CHARS && ready) setOpen(true);
          }}
          onKeyDown={onKeyDown}
        />
        {show ? (
          <div
            className="search-suggest"
            id={listId}
            role="listbox"
            style={{ ["--search-suggest-top" as string]: `${panelTop}px` }}
          >
            {matches.length === 0 ? (
              <p className="search-suggest-empty">შედეგი ვერ მოიძებნა</p>
            ) : (
              matches.map((product, index) => {
                const photo = productPhotos(product)[0] || product.imageUrl || "";
                const thumb = photo ? optimizedImage(photo, 96) : "";
                const price = formatGel(getSalePrice(product).final);
                const sold = isSold(product);
                return (
                  <Link
                    key={product._id}
                    id={`${listId}-opt-${index}`}
                    to={productPath(product)}
                    role="option"
                    aria-selected={active === index}
                    className={`search-suggest-item${active === index ? " is-active" : ""}${sold ? " is-sold" : ""}`}
                    onMouseEnter={() => setActive(index)}
                    onClick={() => {
                      setOpen(false);
                      setActive(-1);
                    }}
                  >
                    <span className="search-suggest-thumb">
                      {thumb ? (
                        <img src={thumb} alt="" width={44} height={44} />
                      ) : null}
                    </span>
                    <span className="search-suggest-copy">
                      <span className="search-suggest-title">{product.title}</span>
                      <span className="search-suggest-meta">
                        {sold ? (
                          <span className="search-suggest-sold">{t("soldStatus")}</span>
                        ) : (
                          labelFor(product)
                        )}
                      </span>
                    </span>
                    <span className="search-suggest-price">{price}</span>
                  </Link>
                );
              })
            )}
            <button
              type="button"
              id={`${listId}-opt-${seeAllIndex}`}
              role="option"
              aria-selected={active === seeAllIndex}
              className={`search-suggest-all${active === seeAllIndex ? " is-active" : ""}`}
              onMouseEnter={() => setActive(seeAllIndex)}
              onClick={goResults}
            >
              ყველა შედეგის ნახვა
            </button>
          </div>
        ) : null}
      </form>
    </div>
  );
}
