import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useCart } from "../context/CartContext";
import { useFavorites } from "../context/FavoritesContext";
import { useLang } from "../i18n/LanguageContext";
import { useAuthModal } from "../context/AuthModalContext";
import { getPlatformCards } from "../services/contentService";
import { getCategories } from "../services/categoryService";
import { getNavItems } from "../services/navService";
import { getProducts } from "../services/productService";
import {
  comparePlatformNames,
  groupPlatformNav,
} from "../utils/platformCatalog";
import {
  categoryHref,
  categoryLabel,
  isGiftCategory,
} from "../utils/categoryMatch";
import {
  FALLBACK_BRAND_NAV,
  FALLBACK_HEADER_CATEGORIES,
} from "../data/fallbackCategories";
import { FALLBACK_NAV_ITEMS } from "../data/fallbackNavItems";
import type { ICategory, IHeaderNavItem, IPlatformCard } from "../types";
import CartPopover from "./CartPopover";
import FavoriteHeart from "./FavoriteHeart";

interface HeaderProps {
  /** @deprecated Prefer API categories; kept as flyout brand fallback seed. */
  categoriesData?: Array<{
    name: string;
    sub: string[];
  }>;
  totalItems: number;
  token: string | null;
  onLogout: () => void;
}

type NavCat = {
  key: string;
  label: string;
  href: string;
  sub: Array<{ name: string; slug: string }>;
  linkClass?: string;
};

function brandSubMap(
  cards: IPlatformCard[],
  brandFallback: Array<{ name: string; sub: string[] }>,
) {
  const brandNav = groupPlatformNav(
    cards,
    brandFallback.length ? brandFallback : FALLBACK_BRAND_NAV,
  );
  return new Map(
    brandNav.map((item) => [item.name.toLowerCase(), item.sub] as const),
  );
}

function resolveFlyoutSubs(
  item: Pick<IHeaderNavItem, "flyoutBrand" | "children" | "key">,
  brandSubs: Map<string, Array<{ name: string; slug: string }>>,
) {
  if (item.children?.length) {
    return item.children
      .slice()
      .sort((a, b) => comparePlatformNames(a.name, b.name));
  }
  const brand = String(item.flyoutBrand || item.key || "")
    .trim()
    .toLowerCase();
  if (!brand || brand === "all" || brand === "sell" || brand === "gifts") {
    return [] as Array<{ name: string; slug: string }>;
  }
  if (brand === "games" || brand === "accessories") return [];
  // brandSubs already sorted by Platform Card order (Classic → 360 → …).
  return (brandSubs.get(brand) || []).slice();
}

/** Preferred path: admin-managed HeaderNavItem rows. */
function buildNavFromItems(
  items: IHeaderNavItem[],
  cards: IPlatformCard[],
  brandFallback: Array<{ name: string; sub: string[] }>,
  lang: "ka" | "en",
): NavCat[] {
  const brandSubs = brandSubMap(cards, brandFallback);
  return items
    .filter((item) => item.visible !== false)
    .slice()
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    .map((item) => {
      const label =
        lang === "en"
          ? String(item.labelEn || item.labelKa || item.key).trim()
          : String(item.labelKa || item.labelEn || item.key).trim();
      return {
        key: String(item.key || item.href || item._id).trim(),
        label,
        href: String(item.href || "/").trim() || "/",
        sub: resolveFlyoutSubs(item, brandSubs),
        linkClass: String(item.linkClass || "").trim() || undefined,
      };
    });
}

/** Legacy fallback when nav-items API is empty/offline — categories + sell. */
function buildHeaderNav(
  categories: ICategory[],
  cards: IPlatformCard[],
  brandFallback: Array<{ name: string; sub: string[] }>,
  lang: "ka" | "en",
  t: (key: "catAll" | "catChineseConsoles" | "catGames" | "catAcc" | "gifts") => string,
): NavCat[] {
  const headerCats = (categories.length
    ? categories.filter((c) => c.showInHeader !== false)
    : FALLBACK_HEADER_CATEGORIES
  )
    .slice()
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

  const brandSubs = brandSubMap(cards, brandFallback);

  const all: NavCat = {
    key: "All",
    label: t("catAll"),
    href: "/",
    sub: [],
  };

  const rest: NavCat[] = headerCats.map((cat) => {
    const slugKey = String(cat.slug || cat.name).trim();
    const brandKey = slugKey.toLowerCase();
    const fromCards = brandSubs.get(brandKey) || [];
    // Prefer platform-card flyout for brand families; kind/gift routes stay flat.
    const sub =
      isGiftCategory(cat) ||
      brandKey === "games" ||
      brandKey === "accessories"
        ? []
        : fromCards;
    let label = categoryLabel(cat, lang);
    if (brandKey === "chinese consoles" && lang === "ka") {
      label = t("catChineseConsoles");
    } else if (brandKey === "games") {
      label = lang === "ka" ? cat.name || t("catGames") : cat.nameEn || t("catGames");
    } else if (brandKey === "accessories") {
      label = lang === "ka" ? cat.name || t("catAcc") : cat.nameEn || t("catAcc");
    } else if (isGiftCategory(cat)) {
      label = t("gifts");
    }
    return {
      key: slugKey,
      label,
      href: categoryHref(cat),
      // fromCards / brandSubs already use Platform Card order.
      sub: sub.slice(),
      linkClass: isGiftCategory(cat) ? "gifts-nav-link" : undefined,
    };
  });

  return [
    all,
    ...rest,
    {
      key: "sell",
      label: lang === "ka" ? "გაყიდე კონსოლი" : "Sell console",
      href: "/sell",
      sub: [],
      linkClass: "sell-nav-link",
    },
  ];
}

type FlyoutPos = { top: number; left: number };

function GeorgiaFlag() {
  return (
    <svg viewBox="0 0 60 40" className="lang-flag-svg" aria-hidden>
      <rect width="60" height="40" fill="#fff" />
      <rect x="26" width="8" height="40" fill="#e8112d" />
      <rect y="16" width="60" height="8" fill="#e8112d" />
      {[
        [11, 7],
        [49, 7],
        [11, 33],
        [49, 33],
      ].map(([x, y]) => (
        <g key={`${x}-${y}`} transform={`translate(${x} ${y})`}>
          <rect x="-1.2" y="-5" width="2.4" height="10" fill="#e8112d" />
          <rect x="-5" y="-1.2" width="10" height="2.4" fill="#e8112d" />
        </g>
      ))}
    </svg>
  );
}

function UsFlag() {
  return (
    <svg viewBox="0 0 60 40" className="lang-flag-svg" aria-hidden>
      <rect width="60" height="40" fill="#b22234" />
      {[6, 12, 18, 24, 30, 36].map((y) => (
        <rect key={y} y={y} width="60" height="3" fill="#fff" />
      ))}
      <rect width="24" height="22" fill="#3c3b6e" />
    </svg>
  );
}

function blurNavFocus() {
  const active = document.activeElement;
  if (active instanceof HTMLElement && active.closest(".main-nav-bar")) {
    active.blur();
  }
}

function isCoarsePointer() {
  return window.matchMedia("(hover: none), (pointer: coarse)").matches;
}

export default function Header({
  categoriesData,
  totalItems,
  token,
  onLogout,
}: HeaderProps) {
  const { t, lang, setLang } = useLang();
  const { openCartDrawer, popoverPulse } = useCart();
  const { count: favoriteCount } = useFavorites();
  const authModal = useAuthModal();
  const location = useLocation();
  const navigate = useNavigate();
  const brandFallback = categoriesData?.length
    ? categoriesData
    : FALLBACK_BRAND_NAV;
  const [searchQuery, setSearchQuery] = useState("");
  const [openNav, setOpenNav] = useState<string | null>(null);
  const [flyoutPos, setFlyoutPos] = useState<FlyoutPos | null>(null);
  const [cartHover, setCartHover] = useState(false);
  const [cartPinned, setCartPinned] = useState(false);
  const [profileHover, setProfileHover] = useState(false);
  const [profilePinned, setProfilePinned] = useState(false);
  const cartCloseTimer = useRef<number | null>(null);
  const navCloseTimer = useRef<number | null>(null);
  const profileCloseTimer = useRef<number | null>(null);
  const headerRef = useRef<HTMLElement | null>(null);
  const openGroupRef = useRef<HTMLElement | null>(null);
  const flyoutRef = useRef<HTMLDivElement | null>(null);
  const [navScrolled, setNavScrolled] = useState(false);
  const [headerHeight, setHeaderHeight] = useState(0);
  const [navCats, setNavCats] = useState<NavCat[]>(() =>
    buildNavFromItems(FALLBACK_NAV_ITEMS, [], brandFallback, lang),
  );

  const cartPopoverOpen = cartHover || cartPinned;
  const profileMenuOpen = profileHover || profilePinned;

  const clearCartCloseTimer = () => {
    if (cartCloseTimer.current != null) {
      window.clearTimeout(cartCloseTimer.current);
      cartCloseTimer.current = null;
    }
  };

  const scheduleCartClose = () => {
    clearCartCloseTimer();
    cartCloseTimer.current = window.setTimeout(() => {
      setCartHover(false);
      cartCloseTimer.current = null;
    }, 140);
  };

  const clearNavCloseTimer = () => {
    if (navCloseTimer.current != null) {
      window.clearTimeout(navCloseTimer.current);
      navCloseTimer.current = null;
    }
  };

  const scheduleNavClose = () => {
    clearNavCloseTimer();
    navCloseTimer.current = window.setTimeout(() => {
      setOpenNav(null);
      navCloseTimer.current = null;
    }, 120);
  };

  const clearProfileCloseTimer = () => {
    if (profileCloseTimer.current != null) {
      window.clearTimeout(profileCloseTimer.current);
      profileCloseTimer.current = null;
    }
  };

  const scheduleProfileClose = () => {
    clearProfileCloseTimer();
    profileCloseTimer.current = window.setTimeout(() => {
      setProfileHover(false);
      profileCloseTimer.current = null;
    }, 140);
  };

  const closeBrandFlyout = () => {
    clearNavCloseTimer();
    setOpenNav(null);
    setFlyoutPos(null);
  };

  const openBrandFlyout = (name: string) => {
    clearNavCloseTimer();
    setOpenNav(name);
  };

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      getNavItems().catch(() => [] as IHeaderNavItem[]),
      getCategories().catch(() => [] as ICategory[]),
      getPlatformCards().catch(() => [] as IPlatformCard[]),
    ])
      .then(([navItems, categories, cards]) => {
        if (cancelled) return;
        const visibleNav = (navItems.length ? navItems : FALLBACK_NAV_ITEMS).filter(
          (item) => item.visible !== false,
        );
        if (visibleNav.length) {
          setNavCats(
            buildNavFromItems(visibleNav, cards, brandFallback, lang),
          );
          return;
        }
        setNavCats(buildHeaderNav(categories, cards, brandFallback, lang, t));
      })
      .catch(() => {
        if (cancelled) return;
        setNavCats(
          buildNavFromItems(FALLBACK_NAV_ITEMS, [], brandFallback, lang),
        );
      });
    getProducts().catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [brandFallback, lang, t]);

  useEffect(() => {
    closeBrandFlyout();
    setCartHover(false);
    setCartPinned(false);
    setProfileHover(false);
    setProfilePinned(false);
    blurNavFocus();
  }, [location.pathname]);

  useEffect(() => {
    if (!popoverPulse) return;
    if (isCoarsePointer()) return;
    clearCartCloseTimer();
    setCartPinned(true);
    setCartHover(true);
  }, [popoverPulse]);

  useEffect(() => {
    const onScroll = () => setNavScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const el = headerRef.current;
    if (!el) return;
    // Spacer / sticky offset = top bar only (category strip scrolls with the page).
    const applyHeight = () => {
      const h = Math.ceil(el.getBoundingClientRect().height);
      setHeaderHeight(h);
      document.documentElement.style.setProperty(
        "--site-header-offset",
        `${h}px`,
      );
    };
    applyHeight();
    const ro = new ResizeObserver(applyHeight);
    ro.observe(el);
    window.addEventListener("resize", applyHeight);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", applyHeight);
    };
  }, [location.pathname, navScrolled]);

  // Close brand flyout once the in-flow category bar leaves the viewport.
  useEffect(() => {
    if (!openNav) return;
    const onScroll = () => {
      const trigger = openGroupRef.current;
      if (!trigger) return;
      const r = trigger.getBoundingClientRect();
      if (r.bottom < headerHeight + 4 || r.top > window.innerHeight - 8) {
        closeBrandFlyout();
        blurNavFocus();
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [openNav, headerHeight]);

  // Keep brand flyout glued under the category trigger while scrolling or resizing.
  useLayoutEffect(() => {
    if (!openNav) {
      setFlyoutPos(null);
      return;
    }

    const place = () => {
      const trigger = openGroupRef.current;
      const menu = flyoutRef.current;
      if (!trigger) return;
      const r = trigger.getBoundingClientRect();
      const menuW = menu?.offsetWidth || 168;
      const menuH = menu?.offsetHeight || 200;
      const gap = 4;
      let left = r.left;
      let top = r.bottom + gap;

      if (left + menuW > window.innerWidth - 8) {
        left = Math.max(8, window.innerWidth - menuW - 8);
      }
      if (left < 8) left = 8;
      if (top + menuH > window.innerHeight - 8) {
        top = Math.max(8, r.top - menuH - gap);
      }
      if (top < 8) top = 8;

      setFlyoutPos({ top, left });
    };

    place();
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    const ro = new ResizeObserver(place);
    if (openGroupRef.current) ro.observe(openGroupRef.current);
    if (flyoutRef.current) ro.observe(flyoutRef.current);

    return () => {
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
      ro.disconnect();
    };
  }, [openNav, navCats]);

  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (
        !target.closest(".main-nav-bar") &&
        !target.closest(".site-nav-flyout")
      ) {
        closeBrandFlyout();
        blurNavFocus();
      }
      if (!target.closest(".cart-control")) {
        setCartHover(false);
        setCartPinned(false);
      }
      if (!target.closest(".profile-control")) {
        setProfileHover(false);
        setProfilePinned(false);
      }
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      closeBrandFlyout();
      setCartHover(false);
      setCartPinned(false);
      setProfileHover(false);
      setProfilePinned(false);
      blurNavFocus();
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKey);
      clearCartCloseTimer();
      clearNavCloseTimer();
      clearProfileCloseTimer();
    };
  }, []);

  const [isDark, setIsDark] = useState(() => {
    return localStorage.getItem("theme") === "dark";
  });

  useEffect(() => {
    if (isDark) {
      document.body.classList.add("dark");
      localStorage.setItem("theme", "dark");
    } else {
      document.body.classList.remove("dark");
      localStorage.setItem("theme", "light");
    }
  }, [isDark]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      window.location.href = `/?search=${encodeURIComponent(searchQuery.trim())}`;
    } else {
      window.location.href = "/";
    }
  };

  const handleCartClick = () => {
    if (isCoarsePointer()) {
      openCartDrawer();
      return;
    }
    if (cartPopoverOpen) {
      setCartPinned(false);
      setCartHover(false);
      navigate("/cart");
      return;
    }
    setCartPinned(true);
    setCartHover(true);
  };

  const handleProfileClick = (e: React.MouseEvent) => {
    if (isCoarsePointer()) {
      e.preventDefault();
      setProfilePinned((v) => !v);
      setProfileHover(true);
      return;
    }
    // Desktop: first click keeps menu; second opens profile page.
    if (profileMenuOpen) {
      setProfilePinned(false);
      setProfileHover(false);
      return;
    }
    e.preventDefault();
    setProfilePinned(true);
    setProfileHover(true);
  };

  const activeFlyout = openNav
    ? navCats.find((cat) => cat.key === openNav)
    : null;

  if (location.pathname.startsWith("/admin")) return null;

  return (
    <>
      <header
        ref={headerRef}
        className={`site-header site-header--compact${navScrolled ? " is-scrolled" : ""}`}
      >
        <div className="site-header-chrome">
          <div className="nav-container">
            <Link to="/" className="site-logo" aria-label="RetroBit">
              <img src="/retrobit.png" alt="" />
              <span className="site-logo-word">RetroBit</span>
            </Link>

            <div className="search-box-wrapper">
              <form onSubmit={handleSearchSubmit} className="search-form">
                <button type="submit" className="search-submit" aria-label={t("search")}>
                  🔍
                </button>
                <input
                  id="site-search"
                  name="q"
                  type="search"
                  autoComplete="off"
                  placeholder={t("search")}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </form>
            </div>

            <div className="nav-links-wrapper">
              <Link
                to="/play"
                className="neon-btn icon-btn play-link"
                title={t("games")}
              >
                <span aria-hidden>🎮</span>
                <span className="btn-label">{t("games")}</span>
              </Link>

              <button
                type="button"
                onClick={() => setIsDark((prev) => !prev)}
                className="neon-btn icon-btn"
                title={isDark ? t("lightMode") : t("darkMode")}
              >
                {isDark ? "☀️" : "🌙"}
              </button>

              <Link
                to="/favorites"
                className="neon-btn icon-btn fav-header-link"
                title={t("favorites")}
                aria-label={t("favorites")}
              >
                <FavoriteHeart variant="header" count={favoriteCount} />
              </Link>

              <div
                className={`cart-control${cartPopoverOpen ? " is-open" : ""}`}
                onMouseEnter={() => {
                  if (isCoarsePointer()) return;
                  clearCartCloseTimer();
                  setCartHover(true);
                }}
                onMouseLeave={() => {
                  if (isCoarsePointer()) return;
                  if (cartPinned) return;
                  scheduleCartClose();
                }}
              >
                <button
                  type="button"
                  className="neon-btn icon-btn cart-trigger"
                  title={t("cart")}
                  aria-expanded={cartPopoverOpen}
                  aria-haspopup="dialog"
                  onClick={handleCartClick}
                  onFocus={() => {
                    if (isCoarsePointer()) return;
                    clearCartCloseTimer();
                    setCartHover(true);
                  }}
                >
                  <span className="cart-trigger-icon" aria-hidden>
                    🛒
                  </span>
                  <span className="btn-label cart-trigger-label">{t("cart")}</span>
                  <span key={totalItems} className="cart-count">
                    {totalItems}
                  </span>
                </button>
                <CartPopover
                  open={cartPopoverOpen && !isCoarsePointer()}
                  onClose={() => {
                    setCartHover(false);
                    setCartPinned(false);
                  }}
                />
              </div>

              {token ? (
                <div
                  className={`profile-control${profileMenuOpen ? " is-open" : ""}`}
                  onMouseEnter={() => {
                    if (isCoarsePointer()) return;
                    clearProfileCloseTimer();
                    setProfileHover(true);
                  }}
                  onMouseLeave={() => {
                    if (isCoarsePointer()) return;
                    if (profilePinned) return;
                    scheduleProfileClose();
                  }}
                >
                  <Link
                    to="/profile"
                    className="neon-btn icon-btn profile-trigger"
                    title={t("profile")}
                    aria-expanded={profileMenuOpen}
                    aria-haspopup="menu"
                    onClick={handleProfileClick}
                    onFocus={() => {
                      if (isCoarsePointer()) return;
                      clearProfileCloseTimer();
                      setProfileHover(true);
                    }}
                  >
                    👤
                    <span className="btn-label">{t("profile")}</span>
                  </Link>
                  {profileMenuOpen ? (
                    <div
                      className="profile-menu"
                      role="menu"
                      aria-label={t("profile")}
                      onMouseEnter={() => {
                        if (isCoarsePointer()) return;
                        clearProfileCloseTimer();
                        setProfileHover(true);
                      }}
                    >
                      <Link
                        to="/profile"
                        role="menuitem"
                        onClick={() => {
                          setProfileHover(false);
                          setProfilePinned(false);
                        }}
                      >
                        {t("profile")}
                      </Link>
                      <Link
                        to="/profile?tab=orders"
                        role="menuitem"
                        onClick={() => {
                          setProfileHover(false);
                          setProfilePinned(false);
                        }}
                      >
                        {t("myOrders")}
                      </Link>
                      <button
                        type="button"
                        role="menuitem"
                        className="profile-menu-logout"
                        onClick={() => {
                          setProfileHover(false);
                          setProfilePinned(false);
                          onLogout();
                        }}
                      >
                        {t("logout")}
                      </button>
                    </div>
                  ) : null}
                </div>
              ) : (
                <button
                  type="button"
                  className="neon-btn icon-btn auth-login"
                  title={t("login")}
                  onClick={() => authModal.show("login")}
                >
                  🔑
                  <span className="btn-label">{t("login")}</span>
                </button>
              )}

              <div className="lang-switch" role="group" aria-label="Language">
                <span className="lang-flag" aria-hidden>
                  {lang === "ka" ? <GeorgiaFlag /> : <UsFlag />}
                </span>
                <div className="lang-codes">
                  <button
                    type="button"
                    className={lang === "ka" ? "on" : ""}
                    onClick={() => setLang("ka")}
                  >
                    GEO
                  </button>
                  <button
                    type="button"
                    className={lang === "en" ? "on" : ""}
                    onClick={() => setLang("en")}
                  >
                    ENG
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </header>
      <div
        className="site-header-spacer"
        style={{ height: headerHeight || undefined }}
        aria-hidden
      />

      {/* In-flow category strip: scrolls away; only the top bar stays fixed */}
      <nav
        className="main-nav-bar site-category-bar"
        aria-label={lang === "ka" ? "კატეგორიები" : "Categories"}
      >
        {navCats.map((cat) => {
          const isOpen = openNav === cat.key;
          const linkClass =
            cat.linkClass ||
            (cat.href === "/gifts" ? "gifts-nav-link" : undefined) ||
            (cat.href === "/sell" ? "sell-nav-link" : undefined);
          return (
            <div
              key={cat.key}
              ref={(node) => {
                if (isOpen) openGroupRef.current = node;
              }}
              className={`dropdown-parent${isOpen ? " is-open" : ""}`}
              onMouseEnter={() => {
                if (isCoarsePointer()) return;
                if (cat.sub.length === 0) {
                  closeBrandFlyout();
                  return;
                }
                openBrandFlyout(cat.key);
              }}
              onMouseLeave={() => {
                if (isCoarsePointer()) return;
                scheduleNavClose();
              }}
            >
              <Link
                to={cat.href}
                className={linkClass}
                aria-expanded={cat.sub.length > 0 ? isOpen : undefined}
                aria-haspopup={cat.sub.length > 0 ? "menu" : undefined}
                onClick={() => {
                  // Always navigate on parent brand click. Hover (desktop)
                  // still opens the platform flyout; do not swallow the link.
                  closeBrandFlyout();
                  requestAnimationFrame(blurNavFocus);
                }}
                onFocus={(event) => {
                  if (
                    cat.sub.length &&
                    event.currentTarget.matches(":focus-visible")
                  ) {
                    openBrandFlyout(cat.key);
                  }
                }}
              >
                {cat.label}
                {cat.sub.length > 0 ? " ▾" : ""}
              </Link>
            </div>
          );
        })}
      </nav>

      {activeFlyout && activeFlyout.sub.length > 0 ? (
        <div
          ref={flyoutRef}
          className="site-nav-flyout site-nav-flyout--below"
          role="menu"
          aria-label={activeFlyout.label}
          style={
            flyoutPos
              ? { top: flyoutPos.top, left: flyoutPos.left }
              : { visibility: "hidden", top: 0, left: 0 }
          }
          onMouseEnter={() => {
            if (isCoarsePointer()) return;
            clearNavCloseTimer();
            openBrandFlyout(activeFlyout.key);
          }}
          onMouseLeave={() => {
            if (isCoarsePointer()) return;
            scheduleNavClose();
          }}
        >
          {activeFlyout.sub.map((subItem) => (
            <Link
              key={subItem.slug}
              role="menuitem"
              to={`/category/${encodeURIComponent(activeFlyout.key)}/${encodeURIComponent(subItem.slug)}`}
              onClick={() => {
                closeBrandFlyout();
                requestAnimationFrame(blurNavFocus);
              }}
            >
              {subItem.name}
            </Link>
          ))}
        </div>
      ) : null}
    </>
  );
}
