import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { cartHasUnavailableItems, useCart } from "../context/CartContext";
import { useLang } from "../i18n/LanguageContext";
import { getProducts } from "../services/productService";
import type { IProduct } from "../types";
import { cartTotals, formatGel, getSalePrice } from "../utils/pricing";
import { suggestAddons } from "../utils/shopAddons";
import { cartLineKey } from "../utils/productColors";
import { shippingNoteShortKa } from "../utils/shipping";
import { useShippingRates } from "../hooks/useShippingRates";

export default function CartDrawer() {
  const {
    cart,
    drawerOpen,
    closeCartDrawer,
    addToCart,
    updateQuantity,
    removeFromCart,
  } = useCart();
  const navigate = useNavigate();
  const { t } = useLang();
  const [addons, setAddons] = useState<IProduct[]>([]);
  const rates = useShippingRates();
  const blocked = cartHasUnavailableItems(cart);

  useEffect(() => {
    if (!drawerOpen) return;
    getProducts()
      .then((list) => {
        const main = cart[0] || null;
        setAddons(suggestAddons(main, list, 8, { includeGames: true }));
      })
      .catch(() => setAddons([]));
  }, [drawerOpen, cart]);

  const money = cartTotals(cart);

  if (!drawerOpen) return null;

  return (
    <div className="cart-drawer-root">
      <button
        type="button"
        className="cart-drawer-dim"
        aria-label="დახურვა"
        onClick={closeCartDrawer}
      />
      <aside className="cart-drawer" role="dialog" aria-label="კალათა">
        <header className="cart-drawer-head">
          <h2>შენი კალათა</h2>
          <button type="button" onClick={closeCartDrawer} aria-label="დახურვა">
            ✕
          </button>
        </header>

        <div className="cart-drawer-body">
          {cart.length === 0 ? (
            <p className="cart-drawer-empty">კალათა ცარიელია.</p>
          ) : (
            <ul className="cart-drawer-list" aria-label="კალათის პროდუქტები">
              {cart.map((item) => {
                const sale = getSalePrice(item);
                return (
                  <li key={cartLineKey(item)} className="cart-drawer-item">
                    <img
                      src={item.imageUrl || ""}
                      alt={item.title || "RetroBit"}
                    />
                    <div className="cart-drawer-item-meta">
                      <strong>{item.title}</strong>
                      {item.selectedColor && (
                        <span className="cart-color">{item.selectedColor}</span>
                      )}
                      {(item.stock ?? 0) <= 0 ? (
                        <span className="cart-oos">{t("soldStatus")}</span>
                      ) : null}
                      <span className="cart-drawer-item-price">
                        {formatGel(sale.final)}
                      </span>
                      <div className="pd-stepper compact">
                        <button
                          type="button"
                          onClick={() =>
                            updateQuantity(
                              cartLineKey(item),
                              item.quantity - 1,
                            )
                          }
                        >
                          −
                        </button>
                        <span>{item.quantity}</span>
                        <button
                          type="button"
                          onClick={() =>
                            updateQuantity(
                              cartLineKey(item),
                              item.quantity + 1,
                            )
                          }
                        >
                          +
                        </button>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="cart-remove"
                      onClick={() => removeFromCart(cartLineKey(item))}
                    >
                      წაშლა
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          {addons.length > 0 && (
            <section className="cart-upsell">
              <h3>დაამატე აქსესუარი ან თამაში</h3>
              <div className="cart-upsell-list">
                {addons.map((item) => {
                  const sale = getSalePrice(item);
                  const inCart = cart.some((c) => c._id === item._id);
                  return (
                    <article key={item._id} className="cart-upsell-card">
                      <img src={item.imageUrl || ""} alt={item.title} />
                      <div className="cart-upsell-meta">
                        <p>{item.title}</p>
                        <strong>{formatGel(sale.final)}</strong>
                      </div>
                      <button
                        type="button"
                        disabled={inCart}
                        onClick={() => addToCart(item)}
                      >
                        {inCart ? "კალათაშია" : "დამატება"}
                      </button>
                    </article>
                  );
                })}
              </div>
            </section>
          )}
        </div>

        <footer className="cart-drawer-foot">
          <div className="cart-drawer-total">
            <span>ჯამი</span>
            <strong>{formatGel(money.total)}</strong>
          </div>
          {money.extraOff > 0 ? (
            <p className="pd-together-off">
              ნაკრები −{money.extraPct}%
            </p>
          ) : null}
          <p className="cart-ship-note">
            {shippingNoteShortKa(rates)}
          </p>
          {blocked ? (
            <p className="cart-oos" role="status">
              კალათაში არის პროდუქტი, რომელიც არ არის მარაგში.
            </p>
          ) : null}
          <button
            type="button"
            className="cart-checkout-btn"
            disabled={cart.length === 0 || blocked}
            onClick={() => {
              closeCartDrawer();
              navigate("/checkout");
            }}
          >
            შეკვეთის გაფორმება
          </button>
          <Link to="/cart" onClick={closeCartDrawer} className="cart-full-link">
            სრული კალათა
          </Link>
        </footer>
      </aside>
    </div>
  );
}
