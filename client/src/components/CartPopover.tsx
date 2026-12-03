import { Link, useNavigate } from "react-router-dom";
import { useCart } from "../context/CartContext";
import { useLang } from "../i18n/LanguageContext";
import { cartTotals, formatGel, getSalePrice } from "../utils/pricing";
import { cartLineKey } from "../utils/productColors";

type CartPopoverProps = {
  open: boolean;
  onClose: () => void;
};

export default function CartPopover({ open, onClose }: CartPopoverProps) {
  const { cart, updateQuantity, removeFromCart } = useCart();
  const { t, lang } = useLang();
  const navigate = useNavigate();
  const money = cartTotals(cart);
  const countLabel =
    lang === "ka"
      ? `${cart.reduce((n, i) => n + i.quantity, 0)} პროდუქტი`
      : `${cart.reduce((n, i) => n + i.quantity, 0)} items`;

  if (!open) return null;

  return (
    <div className="cart-popover" role="dialog" aria-label={t("cart")}>
      <header className="cart-popover-head">
        <strong>{t("cart")}</strong>
        <span>{countLabel}</span>
      </header>

      {cart.length === 0 ? (
        <p className="cart-popover-empty">
          {lang === "ka" ? "კალათა ცარიელია." : "Your cart is empty."}
        </p>
      ) : (
        <ul className="cart-popover-list">
          {cart.map((item) => {
            const sale = getSalePrice(item);
            const key = cartLineKey(item);
            return (
              <li key={key} className="cart-popover-item">
                <img src={item.imageUrl || ""} alt={item.title || "RetroBit"} />
                <div className="cart-popover-meta">
                  <p className="cart-popover-title">{item.title}</p>
                  {item.selectedColor ? (
                    <span className="cart-color">{item.selectedColor}</span>
                  ) : null}
                  <span className="cart-popover-price">
                    {formatGel(sale.final)}
                  </span>
                </div>
                <div className="cart-popover-actions">
                  <button
                    type="button"
                    className="cart-popover-remove"
                    aria-label={lang === "ka" ? "წაშლა" : "Remove"}
                    onClick={() => removeFromCart(key)}
                  >
                    ✕
                  </button>
                  <div className="pd-stepper compact cart-popover-stepper">
                    <button
                      type="button"
                      onClick={() => updateQuantity(key, item.quantity - 1)}
                    >
                      −
                    </button>
                    <span>{item.quantity}</span>
                    <button
                      type="button"
                      onClick={() => updateQuantity(key, item.quantity + 1)}
                    >
                      +
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <footer className="cart-popover-foot">
        <div className="cart-popover-total">
          <span>{lang === "ka" ? "ჯამური ფასი:" : "Total:"}</span>
          <strong>{formatGel(money.total)}</strong>
        </div>
        <button
          type="button"
          className="cart-popover-cta"
          disabled={cart.length === 0}
          onClick={() => {
            onClose();
            navigate("/cart");
          }}
        >
          {lang === "ka" ? "კალათის გახსნა" : "Open cart"}
        </button>
        <Link to="/checkout" className="cart-popover-checkout" onClick={onClose}>
          {lang === "ka" ? "შეკვეთის გაფორმება" : "Checkout"}
        </Link>
      </footer>
    </div>
  );
}
