import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { cartHasUnavailableItems, useCart } from "../context/CartContext";
import API from "../services/api";
import { getProducts } from "../services/productService";
import { availableStock, totalStock } from "../utils/productColors";
import { authService } from "../services/authService";
import {
  getWoltDeliveryQuote,
  type DeliveryMethod,
  type WoltDeliveryQuote,
} from "../services/woltDeliveryService";
import { cartTotals, formatGel, getSalePrice } from "../utils/pricing";
import PaymentMarks from "../components/PaymentMarks";
import CityPicker from "../components/CityPicker";
import { normalizeGePhone } from "../utils/validate";
import SeoHead from "../components/SeoHead";
import {
  computeStandardShippingFee,
  isRegionalShippingZone,
  shippingMeta,
  shippingNoteShortKa,
  shippingOptionForValue,
  shippingOptions,
  zoneFromCity,
} from "../utils/shipping";
import { useShippingRates } from "../hooks/useShippingRates";
import { trackInitiateCheckout } from "../lib/analytics";
import { useLang } from "../i18n/LanguageContext";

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

function FloatField({
  id,
  label,
  name,
  value,
  onChange,
  type = "text",
  placeholder = " ",
  invalid,
  hint,
  required,
}: {
  id: string;
  label: string;
  name: string;
  value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  type?: string;
  placeholder?: string;
  invalid?: boolean;
  hint?: React.ReactNode;
  required?: boolean;
}) {
  return (
    <div className={`checkout-float${invalid ? " is-invalid" : ""}`}>
      <input
        id={id}
        type={type}
        name={name}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        required={required}
        aria-invalid={Boolean(invalid)}
      />
      <label htmlFor={id}>{label}</label>
      {hint}
    </div>
  );
}

export default function Checkout() {
  const { cart, clearCart } = useCart();
  const { t } = useLang();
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
    deliveryMethod: "standard" as DeliveryMethod,
  });
  const [woltQuote, setWoltQuote] = useState<WoltDeliveryQuote | null>(null);
  const [woltQuoteLoading, setWoltQuoteLoading] = useState(false);
  const [woltQuoteError, setWoltQuoteError] = useState("");
  const [storeCredit, setStoreCredit] = useState(0);
  const [applyStoreCredit, setApplyStoreCredit] = useState(false);

  const money = cartTotals(cart);
  const rates = useShippingRates();
  const cityOptions = useMemo(() => shippingOptions(rates), [rates]);
  const shippingZone = useMemo(
    () => zoneFromCity(formData.city),
    [formData.city],
  );
  const standardShippingFee = computeStandardShippingFee(
    rates,
    shippingZone,
    money.total,
  );
  const shippingInfo = shippingMeta(shippingZone, rates);
  const isWolt = formData.deliveryMethod === "wolt";
  const shippingFee = isWolt
    ? woltQuote?.available
      ? woltQuote.fee
      : 0
    : standardShippingFee;
  const grossTotal = money.total + shippingFee;
  const creditApplied = applyStoreCredit
    ? Math.min(storeCredit, grossTotal)
    : 0;
  const totalAmount = Math.round((grossTotal - creditApplied) * 100) / 100;
  const cityOption = shippingOptionForValue(formData.city, rates);
  const needsCustomCity = Boolean(cityOption?.needsCustomCity);
  const quoteCity = needsCustomCity
    ? formData.customCity.trim() || formData.city
    : formData.city;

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
    if (!localStorage.getItem("token")) return;
    authService
      .me()
      .then(({ user }) => {
        const credit = Math.max(0, Number(user.store_credit_balance) || 0);
        setStoreCredit(credit);
        setApplyStoreCredit(credit > 0);
        const known = cityOptions.some((opt) => opt.value === user.city);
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

  // Wolt mock quote for checkout fee/ETA (no real Wolt API while mock mode).
  useEffect(() => {
    if (formData.deliveryMethod !== "wolt") {
      setWoltQuote(null);
      setWoltQuoteError("");
      setWoltQuoteLoading(false);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      setWoltQuoteLoading(true);
      setWoltQuoteError("");
      getWoltDeliveryQuote({
        city: quoteCity,
        address: formData.address,
        phone: formData.phone,
        fullName: formData.fullName,
      })
        .then((quote) => {
          if (cancelled) return;
          setWoltQuote(quote);
          if (!quote.available) {
            setWoltQuoteError(
              quote.reasonKa || "Wolt Express ამ მისამართზე მიუწვდომელია",
            );
          }
        })
        .catch(() => {
          if (cancelled) return;
          setWoltQuote(null);
          setWoltQuoteError("Wolt ფასის შეფასება ვერ ჩაიტვირთა");
        })
        .finally(() => {
          if (!cancelled) setWoltQuoteLoading(false);
        });
    }, 280);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    formData.deliveryMethod,
    formData.address,
    formData.fullName,
    formData.phone,
    quoteCity,
  ]);

  const clearFeedback = () => {
    setFormError("");
    setFieldErrors({});
  };

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) => {
    clearFeedback();
    const { name, value } = e.target;

    setFormData((prev) => {
      const next = { ...prev, [name]: value };
      // Mutual exclusion: Wolt ↔ COD (cash).
      if (name === "deliveryMethod" && value === "wolt") {
        next.paymentMethod = "card";
      }
      if (name === "paymentMethod" && value === "cash") {
        next.deliveryMethod = "standard";
      }
      return next;
    });
  };

  const validate = (): FieldErrors => {
    const errors: FieldErrors = {};

    if (cart.length === 0) {
      errors.cart = "თქვენი კალათა ცარიელია!";
    } else if (cartHasUnavailableItems(cart)) {
      errors.cart =
        "კალათაში არის პროდუქტი, რომელიც არ არის მარაგში. დაბრუნდი კალათაში და წაშალე ის.";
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

    if (
      formData.deliveryMethod === "wolt" &&
      formData.paymentMethod === "cash"
    ) {
      errors.cart = "Wolt Express ხელმისაწვდომია მხოლოდ ონლაინ ბარათით გადახდისას";
    }

    if (
      formData.deliveryMethod === "wolt" &&
      !woltQuoteLoading &&
      woltQuote &&
      !woltQuote.available
    ) {
      errors.address =
        woltQuote.reasonKa || "Wolt Express ამ მისამართზე მიუწვდომელია";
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
      const live = await getProducts({ force: true });
      const byId = new Map(live.map((product) => [String(product._id), product]));
      const liveBlocked = cart.some((item) => {
        const product = byId.get(String(item._id));
        if (!product) return true;
        const onHand = item.selectedColor
          ? availableStock(product, item.selectedColor)
          : totalStock(product);
        return onHand < item.quantity || onHand <= 0;
      });
      if (liveBlocked) {
        setFieldErrors({
          cart: "კალათაში არის პროდუქტი, რომელიც არ არის მარაგში. დაბრუნდი კალათაში და წაშალე ის.",
        });
        setFormError(
          "კალათაში არის პროდუქტი, რომელიც არ არის მარაგში. დაბრუნდი კალათაში და წაშალე ის.",
        );
        setSubmitting(false);
        return;
      }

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
        deliveryMethod: formData.deliveryMethod,
        totalPrice: totalAmount,
        applyStoreCredit,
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
            <h1>მიმღების ინფორმაცია</h1>
          </div>

          <div className="checkout-grid">
            <form
              onSubmit={handleOrderSubmit}
              noValidate
              className="checkout-form"
            >
              <div className="checkout-fields checkout-fields--stack">
                <FloatField
                  id="checkout-fullName"
                  label="მიმღების სახელი და გვარი"
                  name="fullName"
                  value={formData.fullName}
                  onChange={handleChange}
                  required
                  invalid={Boolean(fieldErrors.fullName)}
                  hint={fieldHint("fullName")}
                />

                <FloatField
                  id="checkout-phone"
                  label="ტელეფონის ნომერი"
                  name="phone"
                  type="tel"
                  value={formData.phone}
                  onChange={handleChange}
                  required
                  invalid={Boolean(fieldErrors.phone)}
                  hint={fieldHint("phone")}
                />

                <div className="checkout-city-block">
                  <CityPicker
                    value={formData.city}
                    invalid={Boolean(fieldErrors.city)}
                    options={cityOptions}
                    onChange={(city) => {
                      clearFeedback();
                      setFormData((prev) => ({ ...prev, city }));
                    }}
                  />
                  {fieldHint("city")}
                </div>

                {needsCustomCity && (
                  <FloatField
                    id="checkout-customCity"
                    label="მიუთითეთ რეგიონი / ქალაქი"
                    name="customCity"
                    value={formData.customCity}
                    onChange={handleChange}
                    required
                    invalid={Boolean(fieldErrors.customCity)}
                    hint={fieldHint("customCity")}
                  />
                )}

                <FloatField
                  id="checkout-address"
                  label="ზუსტი მისამართი"
                  name="address"
                  value={formData.address}
                  onChange={handleChange}
                  required
                  invalid={Boolean(fieldErrors.address)}
                  hint={fieldHint("address")}
                />
              </div>

              <fieldset className="pay-methods checkout-pay">
                <legend>მიტანა</legend>
                <label
                  className={
                    formData.deliveryMethod === "standard" ? "on" : ""
                  }
                >
                  <input
                    type="radio"
                    name="deliveryMethod"
                    value="standard"
                    checked={formData.deliveryMethod === "standard"}
                    onChange={handleChange}
                  />
                  სტანდარტული კურიერი
                </label>
                <label
                  className={`${
                    formData.deliveryMethod === "wolt" ? "on" : ""
                  }${
                    formData.paymentMethod === "cash"
                      ? " is-disabled"
                      : ""
                  }`}
                  title={
                    formData.paymentMethod === "cash"
                      ? "Wolt Express მხოლოდ ონლაინ ბარათით"
                      : undefined
                  }
                >
                  <input
                    type="radio"
                    name="deliveryMethod"
                    value="wolt"
                    checked={formData.deliveryMethod === "wolt"}
                    disabled={formData.paymentMethod === "cash"}
                    onChange={handleChange}
                  />
                  Wolt Express / Wolt Drive
                </label>
                {isWolt ? (
                  <p className="cart-ship-note checkout-pay-note" role="status">
                    {woltQuoteLoading
                      ? "Wolt ფასი იტვირთება…"
                      : woltQuote?.available
                        ? `Mock ფასი ${formatGel(woltQuote.fee)} · ${woltQuote.etaLabelKa}${
                            woltQuote.mock || woltQuote.mockMode
                              ? " (mock)"
                              : ""
                          }`
                        : woltQuoteError ||
                          "Wolt Express ამ მისამართზე მიუწვდომელია"}
                  </p>
                ) : (
                  <p className="cart-ship-note checkout-pay-note">
                    {shippingInfo.label}: {shippingInfo.eta}
                  </p>
                )}
              </fieldset>

              <fieldset className="pay-methods checkout-pay">
                <legend>გადახდა</legend>
                <label
                  className={formData.paymentMethod === "card" ? "on" : ""}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    value="card"
                    checked={formData.paymentMethod === "card"}
                    onChange={handleChange}
                  />
                  ონლაინ — ბარათი / Apple Pay / Google Pay
                </label>
                {!isWolt ? (
                  <label
                    className={formData.paymentMethod === "cash" ? "on" : ""}
                  >
                    <input
                      type="radio"
                      name="paymentMethod"
                      value="cash"
                      checked={formData.paymentMethod === "cash"}
                      onChange={handleChange}
                    />
                    კურიერთან გადახდა
                  </label>
                ) : null}
                <PaymentMarks />
                <p className="cart-ship-note checkout-pay-note">
                  {isWolt
                    ? "Wolt Express მოითხოვს ონლაინ ბარათით გადახდას. მიტანა შეიქმნება გადახდის დადასტურების შემდეგ."
                    : formData.paymentMethod === "cash"
                      ? isRegionalShippingZone(shippingZone)
                        ? t("checkoutCodRegion")
                        : t("checkoutCodTbilisi")
                      : t("checkoutPayCard")}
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
                disabled={submitting || cartHasUnavailableItems(cart)}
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
                <span>
                  მიტანა (
                  {isWolt
                    ? "Wolt Express"
                    : shippingInfo.label}
                  )
                </span>
                <span>
                  {isWolt && woltQuoteLoading
                    ? "…"
                    : formatGel(shippingFee)}
                </span>
              </div>
              {storeCredit > 0 ? (
                <>
                  <div className="cart-summary-row">
                    <span>მაღაზიის კრედიტი (+10%)</span>
                    <span>{formatGel(storeCredit)}</span>
                  </div>
                  <label className="cart-summary-row" style={{ cursor: "pointer" }}>
                    <span>
                      <input
                        type="checkbox"
                        checked={applyStoreCredit}
                        onChange={(e) => setApplyStoreCredit(e.target.checked)}
                      />{" "}
                      კრედიტის გამოყენება
                    </span>
                    <span>
                      {creditApplied > 0 ? `−${formatGel(creditApplied)}` : formatGel(0)}
                    </span>
                  </label>
                </>
              ) : null}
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
                {isWolt && woltQuote?.available
                  ? `Wolt Express: ${woltQuote.etaLabelKa}${
                      woltQuote.mock || woltQuote.mockMode ? " · mock" : ""
                    }`
                  : `${shippingInfo.label}: ${shippingInfo.eta}. ${shippingNoteShortKa(rates)}`}
              </p>
            </aside>
          </div>
        </div>
      </div>
    </div>
  );
}
