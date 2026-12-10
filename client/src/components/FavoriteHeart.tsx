import type { ButtonHTMLAttributes } from "react";
import { useFavorites } from "../context/FavoritesContext";
import { useLang } from "../i18n/LanguageContext";

function HeartOutline({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      width="1em"
      height="1em"
      fill="none"
      aria-hidden
    >
      <path
        d="M12 20.5s-6.8-4.2-9.1-8.1C1.2 9.7 2.1 6.4 5 5.3c1.7-.6 3.5-.1 4.7 1.2L12 8.7l2.3-2.2c1.2-1.3 3-1.8 4.7-1.2 2.9 1.1 3.8 4.4 2.1 7.1C18.8 16.3 12 20.5 12 20.5z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function HeartSolid({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      width="1em"
      height="1em"
      fill="currentColor"
      aria-hidden
    >
      <path d="M12 20.5s-6.8-4.2-9.1-8.1C1.2 9.7 2.1 6.4 5 5.3c1.7-.6 3.5-.1 4.7 1.2L12 8.7l2.3-2.2c1.2-1.3 3-1.8 4.7-1.2 2.9 1.1 3.8 4.4 2.1 7.1C18.8 16.3 12 20.5 12 20.5z" />
    </svg>
  );
}

type Variant = "header" | "pdp" | "card";

type Props = {
  productId?: string;
  variant: Variant;
  /** Header-only: show wishlist count badge. */
  count?: number;
} & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children">;

/**
 * MyMarket-style heart:
 * - header: outline icon + red count badge (navigates via parent Link)
 * - pdp: white circular toggle on main photo
 * - card: small corner toggle on Zoommer cards
 */
export default function FavoriteHeart({
  productId,
  variant,
  count = 0,
  className = "",
  onClick,
  ...rest
}: Props) {
  const { t } = useLang();
  const { isFavorite, toggleFavorite } = useFavorites();
  const on = productId ? isFavorite(productId) : false;

  if (variant === "header") {
    return (
      <span className={`fav-heart fav-heart--header ${className}`.trim()}>
        <HeartOutline className="fav-heart-icon" />
        <span className="btn-label">{t("favorites")}</span>
        <span key={count} className="fav-count">
          {count}
        </span>
      </span>
    );
  }

  const label = on ? t("unfavorite") : t("favorite");

  return (
    <button
      type="button"
      className={`fav-heart fav-heart--${variant}${on ? " is-on" : ""} ${className}`.trim()}
      aria-label={label}
      aria-pressed={on}
      title={label}
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        if (productId) toggleFavorite(productId);
        onClick?.(event);
      }}
      {...rest}
    >
      {on ? (
        <HeartSolid className="fav-heart-icon" />
      ) : (
        <HeartOutline className="fav-heart-icon" />
      )}
    </button>
  );
}
