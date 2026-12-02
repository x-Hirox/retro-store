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
  CHECKOUT_PAYMENT_NOTES_KA,
  SHIPPING_OPTIONS,
  SHIPPING_TERMS_KA,
  shippingFeeForZone,
  shippingMeta,
  shippingOptionForValue,
  zoneFromCity,
} from "../utils/shipping";
import { trackInitiateCheckout } from "../lib/analytics";

export default function Checkout() {
  const { cart, clearCart } = useCart();
  const navigate = useNavigate();

  const [submitting, setSubmitting] = useState(false);
  const [acceptedReturns, setAcceptedReturns] = useState(false);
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

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleOrderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (cart.length === 0) {
      alert("თქვენი კალათა ცარიელია!");
      return;
    }

    const phone = normalizeGePhone(formData.phone);
    if (!phone) {
      alert(
        "გთხოვთ მიუთითოთ ტელეფონის სწორი ნომერი (მაგ: +995599123456 ან 599123456)",
      );
      return;
    }

    // ვამოწმებთ არის თუ არა ტოკენი სანამ მოთხოვნას გავაგზავნით
    const token = localStorage.getItem("token");
    if (!token) {
      alert("გთხოვთ გაიაროთ ავტორიზაცია თავიდან!");
      navigate("/login");
      return;
    }

    if (!acceptedReturns) {
      alert("დაბრუნების წესებს უნდა დაეთანხმო.");
      return;
    }

    setSubmitting(true);
    try {
      const finalCity = needsCustomCity
        ? formData.customCity.trim()
        : formData.city;

      if (!finalCity) {
        alert("მიუთითეთ ქალაქი / რეგიონი");
        setSubmitting(false);
        return;
      }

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
        navigate("/");
      }
    } catch (error: unknown) {
      const err = error as { response?: { data?: { message?: string } } };
      alert(err.response?.data?.message || "შეცდომა შეკვეთის გაფორმებისას");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        backgroundColor: "var(--bg)",
        color: "var(--text)",
        padding: "40px 20px",
        transition: "background-color 0.3s ease, color 0.3s ease",
      }}
    >
      <div
        style={{
          maxWidth: "900px",
          margin: "0 auto",
          backgroundColor: "var(--bg)",
          color: "var(--text)",
          border: "1px solid var(--border)",
          borderRadius: "16px",
          padding: "30px",
          boxShadow: "var(--shadow)",
        }}
      >
        <SeoHead
          title="შეკვეთა"
          description="გააფორმე RetroBit შეკვეთა."
          path="/checkout"
          noindex
        />
        <h1 style={{ color: "var(--text-h)", marginBottom: "30px" }}>
          შეკვეთის გაფორმება 🚀
        </h1>

        {/* გამოყენებულია details-grid, რომ მობილურზე ავტომატურად ჩამოვიდეს ქვემოთ */}
        <div className="details-grid" style={{ alignItems: "flex-start" }}>
          {/* ფორმა */}
          <form
            onSubmit={handleOrderSubmit}
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "15px",
              flex: 1,
              width: "100%",
            }}
          >
            <div>
              <label
                style={{
                  display: "block",
                  color: "var(--text)",
                  marginBottom: "5px",
                }}
              >
                სახელი და გვარი
              </label>
              <input
                type="text"
                name="fullName"
                value={formData.fullName}
                onChange={handleChange}
                required
                style={{
                  width: "100%",
                  padding: "10px",
                  borderRadius: "8px",
                  border: "1px solid var(--border)",
                  backgroundColor: "var(--code-bg)",
                  color: "var(--text-h)",
                  boxSizing: "border-box",
                }}
              />
            </div>

            <div>
              <label
                style={{
                  display: "block",
                  color: "var(--text)",
                  marginBottom: "5px",
                }}
              >
                ქალაქი / რეგიონი
              </label>
              <select
                name="city"
                value={formData.city}
                onChange={handleChange}
                style={{
                  width: "100%",
                  padding: "12px",
                  borderRadius: "8px",
                  border: "1px solid var(--border)",
                  backgroundColor: "var(--code-bg)",
                  fontSize: "1rem",
                  color: "var(--text-h)",
                  outline: "none",
                  cursor: "pointer",
                  boxSizing: "border-box",
                }}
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
            </div>

            {needsCustomCity && (
              <div>
                <label
                  style={{
                    display: "block",
                    color: "var(--text)",
                    marginBottom: "5px",
                  }}
                >
                  მიუთითეთ რეგიონი / ქალაქი
                </label>
                <input
                  type="text"
                  name="customCity"
                  value={formData.customCity}
                  onChange={handleChange}
                  required
                  placeholder="მაგ: გორი, ფოთი, თელავი..."
                  style={{
                    width: "100%",
                    padding: "10px",
                    borderRadius: "8px",
                    border: "1px solid var(--border)",
                    backgroundColor: "var(--code-bg)",
                    color: "var(--text-h)",
                    boxSizing: "border-box",
                  }}
                />
              </div>
            )}

            <div>
              <label
                style={{
                  display: "block",
                  color: "var(--text)",
                  marginBottom: "5px",
                }}
              >
                ზუსტი მისამართი
              </label>
              <input
                type="text"
                name="address"
                value={formData.address}
                onChange={handleChange}
                required
                placeholder="მაგ: რუსთაველის გამზირი 12"
                style={{
                  width: "100%",
                  padding: "10px",
                  borderRadius: "8px",
                  border: "1px solid var(--border)",
                  backgroundColor: "var(--code-bg)",
                  color: "var(--text-h)",
                  boxSizing: "border-box",
                }}
              />
            </div>

            <div>
              <label
                style={{
                  display: "block",
                  color: "var(--text)",
                  marginBottom: "5px",
                }}
              >
                ტელეფონის ნომერი
              </label>
              <input
                type="tel"
                name="phone"
                value={formData.phone}
                onChange={handleChange}
                required
                placeholder="+995 599 XX XX XX"
                style={{
                  width: "100%",
                  padding: "10px",
                  borderRadius: "8px",
                  border: "1px solid var(--border)",
                  backgroundColor: "var(--code-bg)",
                  color: "var(--text-h)",
                  boxSizing: "border-box",
                }}
              />
            </div>

            <fieldset className="pay-methods">
              <legend>გადახდა</legend>
              {(
                [
                  ["card", "ონლაინ — ბარათი / Apple Pay / Google Pay"],
                  ["cash", "კურიერთან გადახდა"],
                ] as const
              ).map(([value, label]) => (
                <label key={value} className={formData.paymentMethod === value ? "on" : ""}>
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
                  gap: 6,
                  marginTop: 8,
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
              <p className="cart-ship-note">
                {formData.paymentMethod === "cash"
                  ? "თანხას კურიერს გადაუხდი ჩაბარებისას. ბანკში არ გადახვალ. შეკვეთა იქნება „დასადასტურებელი“ — მარაგი ჩამოიჭრება ადმინის დადასტურებისას."
                  : "ჯერ შეკვეთა იქმნება, შემდეგ გადახვალ წარმატების გვერდზე და იქ დააჭერ «ბანკით გადახდა». მარაგი ჩამოიჭრება გადახდის დადასტურებისას. Visa, Apple Pay და Google Pay ბანკის გვერდზე აირჩევ."}
              </p>
              <p
                className="cart-ship-note"
                style={{ whiteSpace: "pre-line", opacity: 0.9 }}
              >
                {CHECKOUT_PAYMENT_NOTES_KA}
              </p>
            </fieldset>

            <label
              className="cart-ship-note"
              style={{
                display: "flex",
                gap: 8,
                alignItems: "flex-start",
                opacity: 0.75,
                fontSize: 13,
              }}
            >
              <input
                type="checkbox"
                checked={acceptedReturns}
                onChange={(e) => setAcceptedReturns(e.target.checked)}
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

            <button
              type="submit"
              disabled={submitting}
              className="pd-buy-now"
              style={{ width: "100%", marginTop: 8 }}
            >
              {submitting ? "იგზავნება..." : "შეკვეთის დადასტურება"}
            </button>
          </form>

          {/* შეკვეთის შეჯამება */}
          <div
            style={{
              backgroundColor: "var(--code-bg)",
              padding: "20px",
              borderRadius: "12px",
              border: "1px solid var(--border)",
              flex: 1,
              width: "100%",
              boxSizing: "border-box",
            }}
          >
            <h3 style={{ color: "var(--text-h)", marginBottom: "15px" }}>
              თქვენი კალათა 🛒
            </h3>
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "10px",
                maxHeight: "250px",
                overflowY: "auto",
                marginBottom: "20px",
              }}
            >
              {cart.map((item) => (
                <div
                  key={`${item._id}-${item.selectedColor || ""}`}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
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
                marginBottom: "15px",
              }}
            />
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 8,
                fontSize: "1rem",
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
                  fontSize: "1.2rem",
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
              <p className="pd-together-off">
                ნაკრები −{money.extraPct}% · ცალ-ცალკე {formatGel(money.subtotal)}
              </p>
            ) : null}
            <p className="cart-ship-note" style={{ whiteSpace: "pre-line" }}>
              {shippingInfo.label}: {shippingInfo.eta}
              {"\n\n"}
              {SHIPPING_TERMS_KA}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
