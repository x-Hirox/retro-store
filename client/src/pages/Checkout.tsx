import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useCart } from "../context/CartContext";
import API from "../services/api";
import { authService } from "../services/authService";
import { cartTotals, formatGel, getSalePrice } from "../utils/pricing";
import PaymentMarks from "../components/PaymentMarks";
import { normalizeGePhone } from "../utils/validate";
import SeoHead from "../components/SeoHead";
import {
  SHIPPING_NOTE_SHORT_KA,
  SHIPPING_OPTIONS,
  shippingFeeForZone,
  shippingMeta,
  shippingOptionForValue,
  zoneFromCity,
} from "../utils/shipping";
import { trackInitiateCheckout } from "../lib/analytics";

type FieldErrors = {
  fullName?: string;
  city?: string;
  customCity?: string;
  address?: string;
  phone?: string;
  returns?: string;
  cart?: string;
  auth?: string;
};

export default function Checkout() {
  const { cart, clearCart } = useCart();
  const navigate = useNavigate();
  const location = useLocation();
  const fromCart = Boolean(
    (location.state as { fromCart?: boolean } | null)?.fromCart,
  );

  const [submitting, setSubmitting] = useState(false);
  const [acceptedReturns, setAcceptedReturns] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState("");
  const [slideIn, setSlideIn] = useState(!fromCart);
  const [formData, setFormData] = useState({
    fullName: "",
    address: "",
    city: "თბილისი",
    customCity: "",
    phone: "",
    paymentMethod: "card",
  });

  const money = cartTotals(cart);
  const shippingZone = useMemo(
    () => zoneFromCity(formData.city),
    [formData.city],
  );
  const shippingFee = shippingFeeForZone(shippingZone);
  const shippingInfo = shippingMeta(shippingZone);
  const totalAmount = money.total + shippingFee;
  const cityOption = shippingOptionForValue(formData.city);
  const needsCustomCity = Boolean(cityOption?.needsCustomCity);

  useEffect(() => {
    if (!fromCart) {
      setSlideIn(true);
      return;
    }
    const id = requestAnimationFrame(() => {
      requestAnimationFrame(() => setSlideIn(true));
    });
    return () => cancelAnimationFrame(id);
  }, [fromCart]);

  useEffect(() => {
    if (cart.length === 0) return;
    trackInitiateCheckout(
      cart.map((item) => ({
        id: String(item._id),
        name: item.title,
        price: getSalePrice(item).final,
        quantity: item.quantity,
        category: item.category,
      })),
      money.total,
    );
    // Fire once on checkout entry for the current cart snapshot.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    authService
      .me()
      .then(({ user }) => {
        const known = SHIPPING_OPTIONS.some((opt) => opt.value === user.city);
        setFormData((prev) => ({
          ...prev,
          fullName:
            prev.fullName ||
            `${user.firstName || ""} ${user.lastName || ""}`.trim() ||
            user.name ||
            "",
          phone: prev.phone || user.phone || "",
          address: prev.address || user.address || "",
          city: known
            ? user.city || prev.city
            : user.city
              ? "სხვა რეგიონები"
              : prev.city,
          customCity:
            prev.customCity || (!known && user.city ? user.city : ""),
        }));
      })
      .catch(() => undefined);
  }, []);

  const clearFeedback = () => {
    setFormError("");
    setFieldErrors({});
  };

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) => {
    clearFeedback();
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const validate = (): FieldErrors => {
    const errors: FieldErrors = {};

    if (cart.length === 0) {
      errors.cart = "თქვენი კალათა ცარიელია!";
    }

    if (!formData.fullName.trim()) {
      errors.fullName = "მიუთითეთ სახელი და გვარი";
    }

    const finalCity = needsCustomCity
      ? formData.customCity.trim()
      : formData.city.trim();
    if (!finalCity) {
      if (needsCustomCity) errors.customCity = "მიუთითეთ ქალაქი / რეგიონი";
      else errors.city = "მიუთითეთ ქალაქი / რეგიონი";
    }

    if (!formData.address.trim()) {
      errors.address = "მიუთითეთ ზუსტი მისამართი";
    }

    const phone = normalizeGePhone(formData.phone);
    if (!phone) {
      errors.phone =
        "გთხოვთ მიუთითოთ ტელეფონის სწორი ნომერი (მაგ: +995599123456 ან 599123456)";
    }

    if (!localStorage.getItem("token")) {
      errors.auth = "გთხოვთ გაიაროთ ავტორიზაცია თავიდან!";
    }

    if (!acceptedReturns) {
      errors.returns = "დაბრუნების წესებს უნდა დაეთანხმო.";
    }

    return errors;
  };

  const handleOrderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();

    const errors = validate();
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      if (errors.auth) {
        setFormError(errors.auth);
        navigate("/login");
        return;
      }
      setFormError(
        errors.cart ||
          errors.phone ||
          errors.returns ||
          errors.fullName ||
          errors.address ||
          errors.customCity ||
          errors.city ||
          "გთხოვთ შეავსოთ ყველა სავალდებულო ველი",
      );
      return;
    }

    setSubmitting(true);
    try {
      const finalCity = needsCustomCity
        ? formData.customCity.trim()
        : formData.city;
      const phone = normalizeGePhone(formData.phone) || "";

      const orderData = {
        orderItems: cart.map((item) => ({
          product: item._id,
          quantity: item.quantity,
          color: item.selectedColor || "",
        })),
        shippingAddress: {
          fullName: formData.fullName,
          address: formData.address,
          city: finalCity,
          postalCode: "0100",
          phone,
        },
        shippingZone,
        paymentMethod: formData.paymentMethod,
        totalPrice: totalAmount,
      };

      const response = await API.post("/orders", orderData);
      const created = response.data;
      const orderId = created._id || created.order?._id;

      clearCart();

      if (orderId) {
        navigate(`/order-success/${orderId}`, {
          replace: true,
          state: { paymentMethod: formData.paymentMethod },
        });
      } else {
        navigate("/", { replace: true });
      }
    } catch (error: unknown) {
      const err = error as {
        response?: { data?: { message?: string } };
        message?: string;
      };
      const message =
        err.response?.data?.message ||
        (err.message === "Network Error"
          ? "ქსელის შეცდომა — შეამოწმე ინტერნეტი და სცადე თავიდან"
          : "") ||
        "შეცდომა შეკვეთის გაფორმებისას";
      setFormError(message);
    } finally {
      setSubmitting(false);
    }
  };

  const fieldHint = (key: keyof FieldErrors) =>
    fieldErrors[key] ? (
      <p className="checkout-field-error" role="alert">
        {fieldErrors[key]}
      </p>
    ) : null;

  return (
    <div className="checkout-page">
      <SeoHead
        title="შეკვეთა"
        description="გააფორმე RetroBit შეკვეთა."
        path="/checkout"
        noindex
      />
      <div
        className={`checkout-slide${slideIn ? " is-in" : ""}${fromCart ? " from-cart" : ""}`}
      >
        <div className="checkout-panel">
          <div className="checkout-panel-head">
            <button
              type="button"
              className="checkout-back"
              onClick={() => navigate("/cart")}
            >
              ← კალათა
            </button>
            <h1>მიმღები და მისამართი</h1>
          </div>

          <div className="checkout-grid">
            <form
              onSubmit={handleOrderSubmit}
              noValidate
              className="checkout-form"
            >
              <div className="checkout-fields">
                <div className="checkout-field">
                  <label htmlFor="checkout-fullName">სახელი და გვარი</label>
                  <input
                    id="checkout-fullName"
                    type="text"
                    name="fullName"
                    value={formData.fullName}
                    onChange={handleChange}
                    required
                    aria-invalid={Boolean(fieldErrors.fullName)}
                  />
                  {fieldHint("fullName")}
                </div>

                <div className="checkout-field">
                  <label htmlFor="checkout-phone">ტელეფონის ნომერი</label>
                  <input
                    id="checkout-phone"
                    type="tel"
                    name="phone"
                    value={formData.phone}
                    onChange={handleChange}
                    required
                    placeholder="+995 599 XX XX XX"
                    aria-invalid={Boolean(fieldErrors.phone)}
                  />
                  {fieldHint("phone")}
                </div>

                <div className="checkout-field">
                  <label htmlFor="checkout-city">ქალაქი / რეგიონი</label>
                  <select
                    id="checkout-city"
                    name="city"
                    value={formData.city}
                    onChange={handleChange}
                    aria-invalid={Boolean(fieldErrors.city)}
                  >
                    {SHIPPING_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  {fieldHint("city")}
                </div>

                {needsCustomCity && (
                  <div className="checkout-field">
                    <label htmlFor="checkout-customCity">
                      მიუთითეთ რეგიონი / ქალაქი
                    </label>
                    <input
                      id="checkout-customCity"
                      type="text"
                      name="customCity"
                      value={formData.customCity}
                      onChange={handleChange}
                      required
                      placeholder="მაგ: გორი, ფოთი, თელავი..."
                      aria-invalid={Boolean(fieldErrors.customCity)}
                    />
                    {fieldHint("customCity")}
                  </div>
                )}

                <div className="checkout-field checkout-field--wide">
                  <label htmlFor="checkout-address">ზუსტი მისამართი</label>
                  <input
                    id="checkout-address"
                    type="text"
                    name="address"
                    value={formData.address}
                    onChange={handleChange}
                    required
                    placeholder="მაგ: რუსთაველის გამზირი 12"
                    aria-invalid={Boolean(fieldErrors.address)}
                  />
                  {fieldHint("address")}
                </div>
              </div>

              <fieldset className="pay-methods checkout-pay">
                <legend>გადახდა</legend>
                {(
                  [
                    ["card", "ონლაინ — ბარათი / Apple Pay / Google Pay"],
                    ["cash", "კურიერთან გადახდა"],
                  ] as const
                ).map(([value, label]) => (
                  <label
                    key={value}
                    className={formData.paymentMethod === value ? "on" : ""}
                  >
                    <input
                      type="radio"
                      name="paymentMethod"
                      value={value}
                      checked={formData.paymentMethod === value}
                      onChange={handleChange}
                    />
                    {label}
                  </label>
                ))}
                <PaymentMarks />
                <p className="cart-ship-note checkout-pay-note">
                  {formData.paymentMethod === "cash"
                    ? "კურიერთან გადახდა — შეკვეთა „დასადასტურებელია“; მარაგი ჩამოიჭრება ადმინის დადასტურებისას."
                    : "შეკვეთის შემდეგ გადახდის გვერდზე დააჭერ «ბანკით გადახდა» — მარაგი ჩამოიჭრება გადახდის დადასტურებისას."}
                </p>
              </fieldset>

              <label className="checkout-returns">
                <input
                  type="checkbox"
                  checked={acceptedReturns}
                  onChange={(e) => {
                    clearFeedback();
                    setAcceptedReturns(e.target.checked);
                  }}
                  required
                />
                <span>
                  ვეთანხმები{" "}
                  <a href="/returns" target="_blank" rel="noreferrer">
                    დაბრუნების წესებს
                  </a>
                  .
                </span>
              </label>
              {fieldHint("returns")}

              {formError ? (
                <p className="checkout-form-error" role="alert">
                  {formError}
                </p>
              ) : null}

              <button
                type="submit"
                disabled={submitting}
                className="pd-buy-now checkout-submit"
                aria-busy={submitting}
              >
                {submitting ? "იგზავნება..." : "შეკვეთის დადასტურება"}
              </button>
            </form>

            <aside className="checkout-summary" aria-label="ჯამი">
              <h2>შეკვეთა</h2>
              <ul className="cart-summary-lines">
                {cart.map((item) => (
                  <li key={`${item._id}-${item.selectedColor || ""}`}>
                    <span>
                      {item.title}
                      {item.selectedColor ? ` — ${item.selectedColor}` : ""}{" "}
                      (x{item.quantity})
                    </span>
                    <strong>
                      {formatGel(getSalePrice(item).final * item.quantity)}
                    </strong>
                  </li>
                ))}
              </ul>
              <div className="cart-summary-row">
                <span>პროდუქტები</span>
                <span>{formatGel(money.total)}</span>
              </div>
              <div className="cart-summary-row">
                <span>მიტანა ({shippingInfo.label})</span>
                <span>{formatGel(shippingFee)}</span>
              </div>
              <div className="cart-summary-row cart-summary-total">
                <span>სულ ჯამი</span>
                <strong>{formatGel(totalAmount)}</strong>
              </div>
              {money.extraOff > 0 ? (
                <p className="pd-together-off">
                  ნაკრები −{money.extraPct}% · ცალ-ცალკე{" "}
                  {formatGel(money.subtotal)}
                </p>
              ) : null}
              <p className="cart-ship-note">
                {shippingInfo.label}: {shippingInfo.eta}. {SHIPPING_NOTE_SHORT_KA}
              </p>
            </aside>
          </div>
        </div>
      </div>
    </div>
  );
}
