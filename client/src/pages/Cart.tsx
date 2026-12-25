import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { cartHasUnavailableItems, useCart } from "../context/CartContext";
import { useLang } from "../i18n/LanguageContext";
import { cartTotals, formatGel, getSalePrice } from "../utils/pricing";
import { authService } from "../services/authService";
import SeoHead from "../components/SeoHead";
import { productImageAlt } from "../utils/imageAlt";
import { cartLineKey } from "../utils/productColors";
import { shippingNoteShortKa } from "../utils/shipping";
import { useShippingRates } from "../hooks/useShippingRates";

export default function Cart() {
  const { cart, removeFromCart, clearCart, updateQuantity } = useCart();
  const { t } = useLang();
  const navigate = useNavigate();
  const blocked = cartHasUnavailableItems(cart);

  const money = cartTotals(cart);
  const rates = useShippingRates();
  const itemCount = cart.reduce((n, item) => n + item.quantity, 0);
  const [storeCredit, setStoreCredit] = useState(0);

  useEffect(() => {
    if (!localStorage.getItem("token")) return;
    authService
      .me()
      .then(({ user }) =>
        setStoreCredit(Math.max(0, Number(user.store_credit_balance) || 0)),
      )
      .catch(() => setStoreCredit(0));
  }, []);

  if (cart.length === 0) {
    return (
      <div className="pd-status">
        <SeoHead
          title="კალათა"
          description="შენი RetroBit კალათა."
          path="/cart"
          noindex
        />
        <h1>შენი კალათა ცარიელია</h1>
        <button type="button" className="pd-add-cart" onClick={() => navigate("/")}>
          პროდუქტების დათვალიერება
        </button>
      </div>
    );
  }

  return (
    <div className="cart-page cart-page--zoom">
      <SeoHead
        title="კალათა"
        description="შენი RetroBit კალათა."
        path="/cart"
        noindex
      />

      <div className="cart-page-layout">
        <section className="cart-page-main" aria-label="კალათის პროდუქტები">
          <div className="cart-page-heading">
            <h1>
              შენს კალათაში {itemCount} ნივთია
            </h1>
            <button
              type="button"
              className="cart-page-clear"
              onClick={clearCart}
            >
              გასუფთავება
            </button>
          </div>

          <ul className="cart-page-list">
            {cart.map((item) => {
              const sale = getSalePrice(item);
              const key = cartLineKey(item);
              return (
                <li key={key} className="cart-page-item">
                  <img src={item.imageUrl || ""} alt={productImageAlt(item)} />
                  <div className="cart-page-item-meta">
                    <h3>{item.title}</h3>
                    {item.selectedColor ? (
                      <p className="cart-color">{item.selectedColor}</p>
                    ) : null}
                    {(item.stock ?? 0) <= 0 ? (
                      <p className="cart-oos" role="status">
                        {t("soldStatus")}
                      </p>
                    ) : null}
                    <div className="cart-page-item-prices">
                      <strong>{formatGel(sale.final)}</strong>
                      {sale.discount > 0 && sale.original > sale.final ? (
                        <span className="cart-page-was">
                          {formatGel(sale.original)}
                        </span>
                      ) : null}
                    </div>
                  </div>
                  <div className="cart-page-item-controls">
                    <div className="pd-stepper compact cart-page-stepper">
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
                    <button
                      type="button"
                      className="cart-remove"
                      onClick={() => removeFromCart(key)}
                      aria-label="წაშლა"
                    >
                      წაშლა
                    </button>
                  </div>
                  <strong className="cart-page-line-total">
                    {formatGel(sale.final * item.quantity)}
                  </strong>
                </li>
              );
            })}
          </ul>
        </section>

        <aside className="cart-page-summary" aria-label="შეკვეთის შეჯამება">
          <h2>შეკვეთა</h2>
          <ul className="cart-summary-lines">
            {cart.map((item) => {
              const sale = getSalePrice(item);
              return (
                <li key={cartLineKey(item)}>
                  <span>
                    {item.title}
                    {item.selectedColor ? ` — ${item.selectedColor}` : ""}
                    {item.quantity > 1 ? ` ×${item.quantity}` : ""}
                  </span>
                  <strong>{formatGel(sale.final * item.quantity)}</strong>
                </li>
              );
            })}
          </ul>
          <div className="cart-summary-row">
            <span>თანხა</span>
            <span>{formatGel(money.total)}</span>
          </div>
          {money.extraOff > 0 ? (
            <p className="pd-together-off">
              ნაკრები −{money.extraPct}% ({formatGel(money.subtotal)} →{" "}
              {formatGel(money.total)})
            </p>
          ) : null}
          {storeCredit > 0 ? (
            <div className="cart-summary-row">
              <span>მაღაზიის კრედიტი</span>
              <span>{formatGel(storeCredit)}</span>
            </div>
          ) : null}
          <div className="cart-summary-row cart-summary-total">
            <span>გადასახდელი თანხა</span>
            <strong>{formatGel(money.total)}</strong>
          </div>
          {storeCredit > 0 ? (
            <p className="cart-ship-note">
              კრედიტის გამოყენება შეგიძლია checkout-ზე. ბონუსი +10%.
            </p>
          ) : null}
          <p className="cart-ship-note">
            {shippingNoteShortKa(rates)}
          </p>
          {blocked ? (
            <p className="cart-oos" role="status">
              კალათაში არის პროდუქტი, რომელიც არ არის მარაგში. წაშალე ის შეკვეთის გასაგრძელებლად.
            </p>
          ) : null}
          <button
            type="button"
            className="cart-next-btn"
            disabled={blocked}
            onClick={() => navigate("/checkout", { state: { fromCart: true } })}
          >
            შემდეგი
          </button>
        </aside>
      </div>
    </div>
  );
}
