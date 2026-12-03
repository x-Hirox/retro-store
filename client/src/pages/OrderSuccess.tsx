import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import API from "../services/api";
import {
  itemPrice,
  itemTitle,
  payLabel,
  payStatusLabel,
  type InvoiceOrder,
} from "../utils/invoice";
import OrderTracker from "../components/OrderTracker";
import { statusLabel } from "../utils/orderStatus";
import SeoHead from "../components/SeoHead";
import {
  isShippingZone,
  shippingMeta,
  zoneFromCity,
} from "../utils/shipping";
import { trackPurchase } from "../lib/analytics";

function purchaseKey(orderId: string) {
  return `analytics:purchase:${orderId}`;
}

function firePurchaseOnce(order: InvoiceOrder) {
  const orderId = String(order?._id || "");
  if (!orderId) return;
  try {
    if (sessionStorage.getItem(purchaseKey(orderId))) return;
    sessionStorage.setItem(purchaseKey(orderId), "1");
  } catch {
    // sessionStorage may be blocked; still send once per mount via caller
  }

  const items = (order.orderItems || []).map((item, index) => {
    const product = item.product;
    const rawId =
      product &&
      typeof product === "object" &&
      "_id" in product &&
      (product as { _id?: string })._id
        ? String((product as { _id?: string })._id)
        : `line-${index}`;
    return {
      id: rawId,
      name: itemTitle(item),
      price: itemPrice(item),
      quantity: Math.max(1, Number(item.quantity) || 1),
    };
  });

  trackPurchase({
    transactionId: orderId,
    value: Number(order.totalPrice) || 0,
    items,
  });
}

function headingFor(order: InvoiceOrder) {
  if (order.paymentStatus === "paid") return "გადახდა მიღებულია";
  if (order.paymentStatus === "pending") return "ბანკში გადახდა მიმდინარეობს";
  if (
    order.paymentMethod === "cash" ||
    order.status === "PendingConfirmation"
  ) {
    return "შეკვეთა დასადასტურებელია — კურიერთან გადახდა";
  }
  return "შეკვეთა მიღებულია";
}

export default function OrderSuccess() {
  const { id } = useParams();
  const [order, setOrder] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [paying, setPaying] = useState(false);

  useEffect(() => {
    let timer: number | undefined;
    const fetchOrder = async () => {
      try {
        const response = await API.get(`/orders/${id}`);
        setOrder(response.data);
        setError("");
        firePurchaseOnce(response.data);
        if (response.data?.paymentStatus === "pending") {
          timer = window.setTimeout(fetchOrder, 2500);
        }
      } catch {
        setError("შეკვეთის მონაცემები ვერ მოიძებნა.");
      } finally {
        setLoading(false);
      }
    };

    if (id) {
      fetchOrder();
    }
    return () => {
      if (timer) window.clearTimeout(timer);
    };
  }, [id]);

  const retryPay = async () => {
    if (!id) return;
    setPaying(true);
    try {
      const { data } = await API.post(`/orders/${id}/pay`);
      if (data.redirectUrl) {
        window.location.assign(data.redirectUrl);
        return;
      }
      const again = await API.get(`/orders/${id}`);
      setOrder(again.data);
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      alert(ax.response?.data?.message || "გადახდა ვერ დაიწყო");
    } finally {
      setPaying(false);
    }
  };

  if (loading) {
    return (
      <div
        style={{ textAlign: "center", padding: "40px 16px", color: "var(--text)" }}
      >
        იტვირთება...
      </div>
    );
  }

  if (error || !order) {
    return (
      <div style={{ textAlign: "center", padding: "40px 16px", color: "#e74c3c" }}>
        <h2>{error || "შეცდომა მოხდა"}</h2>
        <Link
          to="/"
          style={{
            color: "var(--accent)",
            marginTop: "16px",
            display: "inline-block",
          }}
        >
          მთავარ გვერდზე დაბრუნება
        </Link>
      </div>
    );
  }

  const zone = isShippingZone(order.shippingZone)
    ? order.shippingZone
    : zoneFromCity(order.shippingAddress?.city);
  const meta = shippingMeta(zone);
  const fee =
    typeof order.shippingFee === "number" ? order.shippingFee : meta.fee;

  return (
    <div
      style={{
        minHeight: "100vh",
        backgroundColor: "var(--bg)",
        color: "var(--text)",
        padding: "16px 16px 28px",
      }}
    >
      <div
        style={{
          maxWidth: "1040px",
          margin: "0 auto",
          backgroundColor: "var(--code-bg)",
          border: "1px solid var(--border)",
          borderRadius: "12px",
          padding: "16px 18px",
          boxShadow: "var(--shadow)",
        }}
      >
        <SeoHead
          title="შეკვეთა მიღებულია"
          description="შენი RetroBit შეკვეთა მიღებულია."
          path={`/order-success/${order._id}`}
          noindex
        />

        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "baseline",
            justifyContent: "space-between",
            gap: "8px 16px",
            marginBottom: "16px",
            paddingBottom: "12px",
            borderBottom: "1px solid var(--border)",
          }}
        >
          <h1
            style={{
              color: "var(--text-h)",
              margin: 0,
              fontSize: "clamp(1.5rem, 2.5vw, 1.875rem)",
              lineHeight: 1.25,
            }}
          >
            {headingFor(order)}
          </h1>
          <p style={{ margin: 0, color: "var(--text)", fontSize: "0.95rem" }}>
            ნომერი:{" "}
            <strong style={{ color: "var(--accent)" }}>{order._id}</strong>
          </p>
        </div>

        <div className="os-grid">
          <section>
            <h3
              style={{
                color: "var(--text-h)",
                margin: "0 0 8px",
                fontSize: "1rem",
              }}
            >
              მიწოდება
            </h3>
            <dl className="os-meta">
              <div>
                <dt>სახელი</dt>
                <dd>
                  {order.shippingAddress?.fullName ||
                    order.fullName ||
                    "მომხმარებელი"}
                </dd>
              </div>
              <div>
                <dt>მისამართი</dt>
                <dd>
                  {order.shippingAddress?.city}, {order.shippingAddress?.address}
                </dd>
              </div>
              <div>
                <dt>ტელეფონი</dt>
                <dd>{order.shippingAddress?.phone}</dd>
              </div>
              <div>
                <dt>ზონა / ვადა</dt>
                <dd>
                  {meta.label} · {meta.eta}
                </dd>
              </div>
              <div>
                <dt>მიტანის საფასური</dt>
                <dd>{Number(fee).toFixed(2)} ₾</dd>
              </div>
              <div>
                <dt>გადახდა</dt>
                <dd>
                  {payLabel(order.paymentMethod)}
                  {order.paymentProvider
                    ? ` · ${String(order.paymentProvider).toUpperCase()}`
                    : ""}{" "}
                  · {payStatusLabel(order.paymentStatus)}
                </dd>
              </div>
              <div>
                <dt>სტატუსი</dt>
                <dd>{statusLabel(order.status)}</dd>
              </div>
              {order.trackingCode ? (
                <div>
                  <dt>თრექინგი</dt>
                  <dd>
                    {order.trackingCode}
                    {order.courierName ? ` · ${order.courierName}` : ""}
                  </dd>
                </div>
              ) : null}
            </dl>

            <div style={{ marginTop: 10 }}>
              <OrderTracker status={order.status} />
            </div>

            {order.paymentMethod === "cash" ? (
              <p className="os-note">
                კურიერთან გადახდა — დასადასტურებელი. თანხას ჩაბარებისას გადაუხდი;
                გაგზავნა ტელეფონით ან შეტყობინებით დადასტურების შემდეგ.
              </p>
            ) : order.paymentStatus !== "paid" ? (
              <div style={{ marginTop: 12 }}>
                <p className="cart-ship-note" style={{ marginBottom: 10 }}>
                  {order.paymentStatus === "pending"
                    ? "ბანკის გვერდზე ხარ ან გადახდა ჯერ დასრულდა. თუ არ გადახდილა, სცადე ხელახლა."
                    : "შეკვეთა შენახულია. აქ აირჩიე «ბანკით გადახდა» — Visa, Apple Pay და Google Pay ბანკის გვერდზე გამოჩნდება."}
                </p>
                <button
                  type="button"
                  className="pd-buy-now"
                  disabled={paying}
                  onClick={retryPay}
                >
                  {paying ? "იგზავნება..." : "ბანკით გადახდა"}
                </button>
              </div>
            ) : null}
          </section>

          <section>
            <h3
              style={{
                color: "var(--text-h)",
                margin: "0 0 8px",
                fontSize: "1rem",
              }}
            >
              პროდუქტები
            </h3>
            <div
              style={{ display: "flex", flexDirection: "column", gap: "8px" }}
            >
              {order.orderItems?.map((item: any, index: number) => {
                const price = itemPrice(item);
                return (
                  <div
                    key={index}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      gap: 12,
                      fontSize: "0.95rem",
                      borderBottom: "1px dashed var(--border)",
                      paddingBottom: "6px",
                    }}
                  >
                    <span>
                      {itemTitle(item)} (x{item.quantity})
                    </span>
                    <span
                      style={{
                        fontWeight: "bold",
                        color: "var(--text-h)",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {(price * item.quantity).toFixed(2)} ₾
                    </span>
                  </div>
                );
              })}
            </div>

            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 6,
                fontSize: "0.95rem",
                color: "var(--text-h)",
                marginTop: 12,
                borderTop: "1px solid var(--border)",
                paddingTop: 10,
              }}
            >
              {typeof order.itemsSubtotal === "number" ? (
                <div
                  style={{ display: "flex", justifyContent: "space-between" }}
                >
                  <span>პროდუქტები:</span>
                  <span>{Number(order.itemsSubtotal).toFixed(2)} ₾</span>
                </div>
              ) : null}
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span>მიტანის საფასური:</span>
                <span>{Number(fee).toFixed(2)} ₾</span>
              </div>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  fontSize: "1.15rem",
                  fontWeight: "bold",
                }}
              >
                <span>სულ გადასახდელი:</span>
                <span style={{ color: "var(--accent)" }}>
                  {Number(order.totalPrice || 0).toFixed(2)} ₾
                </span>
              </div>
            </div>

            <div
              style={{
                display: "flex",
                gap: "10px",
                justifyContent: "flex-end",
                flexWrap: "wrap",
                marginTop: 16,
              }}
            >
              <Link
                to="/profile?tab=orders"
                style={{
                  backgroundColor: "transparent",
                  color: "var(--text-h)",
                  border: "1px solid var(--border)",
                  padding: "10px 16px",
                  borderRadius: "8px",
                  textDecoration: "none",
                  fontWeight: "bold",
                }}
              >
                ჩემი შეკვეთები
              </Link>
              <Link
                to="/"
                style={{
                  backgroundColor: "var(--accent)",
                  color: "white",
                  padding: "10px 16px",
                  borderRadius: "8px",
                  textDecoration: "none",
                  fontWeight: "bold",
                }}
              >
                მთავარ გვერდზე დაბრუნება
              </Link>
            </div>
          </section>
        </div>
      </div>

      <style>{`
        .os-grid {
          display: grid;
          grid-template-columns: 1fr;
          gap: 14px;
        }
        @media (min-width: 760px) {
          .os-grid {
            grid-template-columns: 1.05fr 0.95fr;
            gap: 18px;
            align-items: start;
          }
        }
        .os-meta {
          margin: 0;
          display: grid;
          gap: 6px;
        }
        .os-meta > div {
          display: grid;
          grid-template-columns: 7.5rem 1fr;
          gap: 8px;
          font-size: 0.95rem;
          line-height: 1.35;
        }
        .os-meta dt {
          margin: 0;
          color: var(--text);
          opacity: 0.85;
          font-weight: 600;
        }
        .os-meta dd {
          margin: 0;
          color: var(--text-h);
        }
        .os-note {
          margin: 12px 0 0;
          padding: 10px 12px;
          border-radius: 10px;
          border: 1px solid var(--border);
          background: rgba(16, 185, 129, 0.12);
          line-height: 1.45;
          font-size: 0.95rem;
        }
        @media (max-width: 520px) {
          .os-meta > div {
            grid-template-columns: 1fr;
            gap: 2px;
          }
        }
      `}</style>
    </div>
  );
}
