import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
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

  const [submitting, setSubmitting] = useState(false);
  const [acceptedReturns, setAcceptedReturns] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState("");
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
      <p
        role="alert"
        style={{
          color: "#dc2626",
          fontSize: "0.85rem",
          margin: "4px 0 0",
        }}
      >
        {fieldErrors[key]}
      </p>
    ) : null;

  const inputStyle: React.CSSProperties = {
    width: "100%",
    padding: "8px 10px",
    borderRadius: "8px",
    border: "1px solid var(--border)",
    backgroundColor: "var(--code-bg)",
    color: "var(--text-h)",
    boxSizing: "border-box",
    fontSize: "1rem",
  };

  const labelStyle: React.CSSProperties = {
    display: "block",
    color: "var(--text)",
    marginBottom: "3px",
    fontSize: "0.92rem",
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        backgroundColor: "var(--bg)",
        color: "var(--text)",
        padding: "16px 16px 28px",
        transition: "background-color 0.3s ease, color 0.3s ease",
      }}
    >
      <div
        style={{
          maxWidth: "1040px",
          margin: "0 auto",
          backgroundColor: "var(--bg)",
          color: "var(--text)",
          border: "1px solid var(--border)",
          borderRadius: "12px",
          padding: "14px 16px 14px",
          boxShadow: "var(--shadow)",
        }}
      >
        <SeoHead
          title="შეკვეთა"
          description="გააფორმე RetroBit შეკვეთა."
          path="/checkout"
          noindex
        />
        <h1
          style={{
            color: "var(--text-h)",
            margin: "0 0 12px",
            fontSize: "clamp(1.5rem, 2.5vw, 1.875rem)",
            lineHeight: 1.25,
          }}
        >
          შეკვეთის გაფორმება
        </h1>

        <div className="details-grid" style={{ alignItems: "flex-start", gap: 14 }}>
          <form
            onSubmit={handleOrderSubmit}
            noValidate
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "10px",
              flex: 1,
              width: "100%",
            }}
          >
            <div>
              <label style={labelStyle}>სახელი და გვარი</label>
              <input
                type="text"
                name="fullName"
                value={formData.fullName}
                onChange={handleChange}
                required
                aria-invalid={Boolean(fieldErrors.fullName)}
                style={inputStyle}
              />
              {fieldHint("fullName")}
            </div>

            <div>
              <label style={labelStyle}>ქალაქი / რეგიონი</label>
              <select
                name="city"
                value={formData.city}
                onChange={handleChange}
                aria-invalid={Boolean(fieldErrors.city)}
                style={{ ...inputStyle, cursor: "pointer", outline: "none" }}
              >
                {SHIPPING_OPTIONS.map((opt) => (
                  <option
                    key={opt.value}
                    value={opt.value}
                    style={{
                      backgroundColor: "var(--bg)",
                      color: "var(--text-h)",
                    }}
                  >
                    {opt.label}
                  </option>
                ))}
              </select>
              {fieldHint("city")}
            </div>

            {needsCustomCity && (
              <div>
                <label style={labelStyle}>მიუთითეთ რეგიონი / ქალაქი</label>
                <input
                  type="text"
                  name="customCity"
                  value={formData.customCity}
                  onChange={handleChange}
                  required
                  placeholder="მაგ: გორი, ფოთი, თელავი..."
                  aria-invalid={Boolean(fieldErrors.customCity)}
                  style={inputStyle}
                />
                {fieldHint("customCity")}
              </div>
            )}

            <div>
              <label style={labelStyle}>ზუსტი მისამართი</label>
              <input
                type="text"
                name="address"
                value={formData.address}
                onChange={handleChange}
                required
                placeholder="მაგ: რუსთაველის გამზირი 12"
                aria-invalid={Boolean(fieldErrors.address)}
                style={inputStyle}
              />
              {fieldHint("address")}
            </div>

            <div>
              <label style={labelStyle}>ტელეფონის ნომერი</label>
              <input
                type="tel"
                name="phone"
                value={formData.phone}
                onChange={handleChange}
                required
                placeholder="+995 599 XX XX XX"
                aria-invalid={Boolean(fieldErrors.phone)}
                style={inputStyle}
              />
              {fieldHint("phone")}
            </div>

            <fieldset className="pay-methods" style={{ padding: 10, gap: 6 }}>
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
                  style={{ padding: "6px 8px" }}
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
              <div
                className="cart-ship-note"
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 4,
                  marginTop: 4,
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span>მიტანის საფასური ({shippingInfo.label}):</span>
                  <strong>{formatGel(shippingFee)}</strong>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span>სულ ჯამი:</span>
                  <strong style={{ color: "var(--accent)" }}>
                    {formatGel(totalAmount)}
                  </strong>
                </div>
              </div>
              <p className="cart-ship-note" style={{ margin: "4px 0 0" }}>
                {formData.paymentMethod === "cash"
                  ? "კურიერთან გადახდა — შეკვეთა „დასადასტურებელია“; მარაგი ჩამოიჭრება ადმინის დადასტურებისას."
                  : "შეკვეთის შემდეგ გადახდის გვერდზე დააჭერ «ბანკით გადახდა» — მარაგი ჩამოიჭრება გადახდის დადასტურებისას."}
              </p>
            </fieldset>

            <label
              className="cart-ship-note"
              style={{
                display: "flex",
                gap: 8,
                alignItems: "flex-start",
                opacity: 0.85,
                fontSize: 13,
                margin: 0,
              }}
            >
              <input
                type="checkbox"
                checked={acceptedReturns}
                onChange={(e) => {
                  clearFeedback();
                  setAcceptedReturns(e.target.checked);
                }}
                required
                style={{ marginTop: 2 }}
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
              <p
                role="alert"
                style={{
                  margin: 0,
                  padding: "8px 10px",
                  borderRadius: 8,
                  border: "1px solid #fecaca",
                  background: "#fef2f2",
                  color: "#b91c1c",
                  fontSize: "0.92rem",
                }}
              >
                {formError}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={submitting}
              className="pd-buy-now"
              aria-busy={submitting}
              style={{
                width: "100%",
                marginTop: 2,
                opacity: submitting ? 0.75 : 1,
                cursor: submitting ? "wait" : "pointer",
              }}
            >
              {submitting ? "იგზავნება..." : "შეკვეთის დადასტურება"}
            </button>
          </form>

          <div
            style={{
              backgroundColor: "var(--code-bg)",
              padding: "14px",
              borderRadius: "12px",
              border: "1px solid var(--border)",
              flex: 1,
              width: "100%",
              boxSizing: "border-box",
            }}
          >
            <h3
              style={{
                color: "var(--text-h)",
                margin: "0 0 10px",
                fontSize: "1.05rem",
              }}
            >
              თქვენი კალათა
            </h3>
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "8px",
                maxHeight: "200px",
                overflowY: "auto",
                marginBottom: "12px",
              }}
            >
              {cart.map((item) => (
                <div
                  key={`${item._id}-${item.selectedColor || ""}`}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    gap: 8,
                    fontSize: "0.95rem",
                    color: "var(--text)",
                  }}
                >
                  <span>
                    {item.title}
                    {item.selectedColor ? ` — ${item.selectedColor}` : ""}{" "}
                    (x{item.quantity})
                  </span>
                  <span style={{ fontWeight: "bold", color: "var(--text-h)" }}>
                    {formatGel(getSalePrice(item).final * item.quantity)}
                  </span>
                </div>
              ))}
            </div>
            <hr
              style={{
                border: "0",
                borderTop: "1px solid var(--border)",
                margin: "0 0 10px",
              }}
            />
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 6,
                fontSize: "0.98rem",
                color: "var(--text-h)",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                }}
              >
                <span>პროდუქტები:</span>
                <span>{formatGel(money.total)}</span>
              </div>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                }}
              >
                <span>მიტანის საფასური:</span>
                <span>{formatGel(shippingFee)}</span>
              </div>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  fontSize: "1.1rem",
                  fontWeight: "bold",
                }}
              >
                <span>სულ ჯამი:</span>
                <span style={{ color: "var(--accent)" }}>
                  {formatGel(totalAmount)}
                </span>
              </div>
            </div>
            {money.extraOff > 0 ? (
              <p className="pd-together-off" style={{ marginTop: 8 }}>
                ნაკრები −{money.extraPct}% · ცალ-ცალკე {formatGel(money.subtotal)}
              </p>
            ) : null}
            <p className="cart-ship-note" style={{ marginTop: 8 }}>
              {shippingInfo.label}: {shippingInfo.eta}. {SHIPPING_NOTE_SHORT_KA}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
