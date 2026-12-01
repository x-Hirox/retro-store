import { useEffect, useMemo, useState } from "react";
import API from "../../services/api";
import OrderTracker from "../../components/OrderTracker";
import {
  PIPELINE,
  STATUS_COLOR,
  statusLabel,
} from "../../utils/orderStatus";
import {
  itemPrice,
  itemTitle,
  payLabel,
  payStatusLabel,
  printInvoice,
  printShippingLabel,
} from "../../utils/invoice";
import { shippingMeta, zoneFromCity, isShippingZone } from "../../utils/shipping";
import AdminSaveBanner from "../../components/AdminSaveBanner";
import { saveErrorMessage, type AdminSaveStatus } from "../../utils/adminSave";

type AdminOrder = {
  _id: string;
  createdAt?: string;
  status?: string;
  totalPrice?: number;
  itemsSubtotal?: number;
  shippingFee?: number;
  shippingZone?: string;
  paymentMethod?: string;
  paymentStatus?: string;
  paymentProvider?: string;
  trackingCode?: string;
  courierName?: string;
  adminNote?: string;
  statusHistory?: Array<{ status: string; at?: string; note?: string }>;
  user?: {
    email?: string;
    name?: string;
    firstName?: string;
    lastName?: string;
    phone?: string;
  };
  shippingAddress?: {
    fullName?: string;
    address?: string;
    city?: string;
    phone?: string;
  };
  orderItems?: Array<{
    title?: string;
    quantity?: number;
    price?: number;
    imageUrl?: string;
    color?: string;
    platform?: string;
    product?: { title?: string; price?: number; imageUrl?: string };
  }>;
};

const FILTERS = [
  "all",
  "PendingConfirmation",
  ...PIPELINE,
  "Cancelled",
] as const;

export default function AdminOrders({ initialStatus = "all" }: { initialStatus?: string }) {
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState(initialStatus || "all");
  const [q, setQ] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<AdminSaveStatus | null>(null);

  const load = async (status = filter, search = q) => {
    setLoading(true);
    try {
      const params: Record<string, string> = {};
      if (status && status !== "all") params.status = status;
      if (search.trim()) params.q = search.trim();
      const res = await API.get("/orders", { params });
      setOrders(res.data);
    } catch {
      setOrders([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load(initialStatus || "all", "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (initialStatus && initialStatus !== filter) {
      setFilter(initialStatus);
      load(initialStatus, q);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialStatus]);

  const counts = useMemo(() => {
    const map: Record<string, number> = { all: orders.length };
    for (const order of orders) {
      const key = order.status || "Pending";
      map[key] = (map[key] || 0) + 1;
    }
    return map;
  }, [orders]);

  const save = async (
    id: string,
    body: Record<string, string>,
  ) => {
    setBusy(id);
    setStatusMsg(null);
    try {
      const { data } = await API.put(`/orders/${id}/status`, body);
      setOrders((prev) => prev.map((o) => (o._id === id ? { ...o, ...data } : o)));
      setStatusMsg({ kind: "ok", text: "შეკვეთა განახლდა" });
    } catch (err: unknown) {
      setStatusMsg({ kind: "err", text: saveErrorMessage(err) });
    } finally {
      setBusy(null);
    }
  };

  return (
    <div>
      <AdminSaveBanner status={statusMsg} />
      <div className="admin-toolbar">
        <input
          className="admin-search"
          placeholder="ძებნა: სახელი, ტელეფონი, ID, პროდუქტი..."
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") load(filter, q);
          }}
        />
        <button type="button" className="admin-btn" onClick={() => load(filter, q)}>
          ძებნა
        </button>
        <button type="button" className="admin-btn ghost" onClick={() => load(filter, q)}>
          განახლება
        </button>
      </div>

      <div className="admin-pills">
        {FILTERS.map((id) => (
          <button
            key={id}
            type="button"
            className={filter === id ? "on" : ""}
            onClick={() => {
              setFilter(id);
              load(id, q);
            }}
          >
            {id === "all" ? "ყველა" : statusLabel(id)}
            {filter === "all" && id !== "all" && counts[id] ? ` (${counts[id]})` : ""}
          </button>
        ))}
      </div>

      {loading ? (
        <p className="admin-muted">იტვირთება...</p>
      ) : orders.length === 0 ? (
        <p className="admin-muted">შეკვეთები არ არის.</p>
      ) : (
        <div className="admin-orders">
          {orders.map((order) => {
            const open = openId === order._id;
            const name =
              order.shippingAddress?.fullName ||
              `${order.user?.firstName || ""} ${order.user?.lastName || ""}`.trim() ||
              order.user?.name ||
              order.user?.email ||
              "უცნობი";
            return (
              <article key={order._id} className="admin-order">
                <header>
                  <div>
                    <strong>#{String(order._id).slice(-8).toUpperCase()}</strong>
                    <p>
                      {name}
                      {order.status === "PendingConfirmation" ? (
                        <span
                          style={{
                            marginLeft: 8,
                            color: STATUS_COLOR.PendingConfirmation,
                            fontWeight: 600,
                          }}
                        >
                          · დასადასტურებელი
                        </span>
                      ) : null}
                    </p>
                    <p className="admin-muted" style={{ margin: "4px 0 0" }}>
                      ტელ:{" "}
                      {order.shippingAddress?.phone || order.user?.phone || "—"}
                      {" · "}
                      {order.shippingAddress?.address || "—"}
                      {order.shippingAddress?.city
                        ? `, ${order.shippingAddress.city}`
                        : ""}
                      {(() => {
                        const zone = isShippingZone(order.shippingZone)
                          ? order.shippingZone
                          : zoneFromCity(order.shippingAddress?.city);
                        const meta = shippingMeta(zone);
                        const fee =
                          typeof order.shippingFee === "number"
                            ? order.shippingFee
                            : meta.fee;
                        return ` · ზონა: ${meta.label} (${fee.toFixed(0)} ₾)`;
                      })()}
                    </p>
                    <small>
                      {order.createdAt
                        ? new Date(order.createdAt).toLocaleString("ka-GE")
                        : ""}{" "}
                      · გადახდა: <b>{payLabel(order.paymentMethod)}</b> ·{" "}
                      {payStatusLabel(order.paymentStatus)}
                    </small>
                  </div>
                  <div className="admin-order-money">
                    <b>{Number(order.totalPrice || 0).toFixed(2)} ₾</b>
                    <span
                      className="admin-badge"
                      style={{
                        background: STATUS_COLOR[order.status || "Pending"],
                      }}
                    >
                      {statusLabel(order.status)}
                    </span>
                    <button
                      type="button"
                      className="admin-btn ghost"
                      onClick={() => setOpenId(open ? null : order._id)}
                    >
                      {open ? "დახურვა" : "მართვა"}
                    </button>
                  </div>
                </header>

                <OrderTracker status={order.status} />

                {open && (
                  <div className="admin-order-body">
                    <ul className="admin-items">
                      {(order.orderItems || []).map((item, i) => (
                        <li key={i}>
                          {item.imageUrl || item.product?.imageUrl ? (
                            <img
                              src={item.imageUrl || item.product?.imageUrl}
                              alt=""
                            />
                          ) : null}
                          <span>
                            {itemTitle(item)} × {item.quantity}
                          </span>
                          <b>
                            {(
                              itemPrice(item) * Number(item.quantity || 1)
                            ).toFixed(2)}{" "}
                            ₾
                          </b>
                        </li>
                      ))}
                    </ul>
                    <div
                      className="admin-muted"
                      style={{
                        display: "grid",
                        gap: 4,
                        marginBottom: 10,
                        lineHeight: 1.45,
                      }}
                    >
                      <div>
                        <b>გადახდის ტიპი:</b> {payLabel(order.paymentMethod)} ·{" "}
                        {payStatusLabel(order.paymentStatus)}
                      </div>
                      <div>
                        <b>ტელეფონი:</b>{" "}
                        {order.shippingAddress?.phone ||
                          order.user?.phone ||
                          "—"}
                      </div>
                      <div>
                        <b>მისამართი:</b>{" "}
                        {order.shippingAddress?.address || "—"}
                        {order.shippingAddress?.city
                          ? `, ${order.shippingAddress.city}`
                          : ""}
                      </div>
                      <div>
                        <b>მიწოდების ზონა:</b>{" "}
                        {(() => {
                          const zone = isShippingZone(order.shippingZone)
                            ? order.shippingZone
                            : zoneFromCity(order.shippingAddress?.city);
                          const meta = shippingMeta(zone);
                          const fee =
                            typeof order.shippingFee === "number"
                              ? order.shippingFee
                              : meta.fee;
                          return `${meta.label} · მიტანა ${fee.toFixed(0)} ₾ · ${meta.eta}`;
                        })()}
                      </div>
                      {order.user?.email ? (
                        <div>
                          <b>ელფოსტა:</b> {order.user.email}
                        </div>
                      ) : null}
                    </div>

                    <div className="admin-flow">
                      {order.status === "PendingConfirmation" ? (
                        <button
                          type="button"
                          disabled={busy === order._id}
                          className="on"
                          onClick={() =>
                            save(order._id, {
                              status: "Processing",
                              note: "ადმინმა დაადასტურა COD — მარაგი ჩამოიჭრა",
                            })
                          }
                        >
                          დადასტურება
                        </button>
                      ) : null}
                      {PIPELINE.map((step) => (
                        <button
                          key={step}
                          type="button"
                          disabled={busy === order._id}
                          className={order.status === step ? "on" : ""}
                          onClick={() => save(order._id, { status: step })}
                        >
                          {statusLabel(step)}
                        </button>
                      ))}
                      <button
                        type="button"
                        className="danger"
                        disabled={busy === order._id}
                        onClick={() => {
                          const rejecting =
                            order.status === "PendingConfirmation";
                          const msg = rejecting
                            ? "უარყოფილია ეს დასადასტურებელი შეკვეთა? თუ მარაგი ჩამოჭრილი იყო, დაბრუნდება."
                            : "გაუქმდეს შეკვეთა? თუ მარაგი ჩამოჭრილი იყო, დაბრუნდება.";
                          if (window.confirm(msg)) {
                            save(order._id, {
                              status: "Cancelled",
                              note: rejecting
                                ? "ადმინმა უარყო (დასადასტურებელი)"
                                : "ადმინმა გააუქმა",
                            });
                          }
                        }}
                      >
                        {order.status === "PendingConfirmation"
                          ? "უარყოფა"
                          : "გაუქმება"}
                      </button>
                    </div>

                    <div className="admin-grid-2">
                      <label>
                        თრექინგის კოდი
                        <input
                          defaultValue={order.trackingCode || ""}
                          onBlur={(e) => {
                            const value = e.target.value.trim();
                            if (value !== (order.trackingCode || "")) {
                              save(order._id, {
                                status: order.status || "Shipped",
                                trackingCode: value,
                              });
                            }
                          }}
                          placeholder="მაგ: GEO123456"
                        />
                      </label>
                      <label>
                        კურიერი
                        <input
                          defaultValue={order.courierName || ""}
                          onBlur={(e) => {
                            const value = e.target.value.trim();
                            if (value !== (order.courierName || "")) {
                              save(order._id, {
                                status: order.status || "Shipped",
                                courierName: value,
                              });
                            }
                          }}
                          placeholder="მაგ: Wolt / Glovo / საკურიერო"
                        />
                      </label>
                      <label>
                        გადახდა
                        <select
                          value={order.paymentStatus || "unpaid"}
                          onChange={(e) =>
                            save(order._id, {
                              status: order.status || "Pending",
                              paymentStatus: e.target.value,
                            })
                          }
                        >
                          <option value="unpaid">გადაუხდელი</option>
                          <option value="pending">ბანკში მოლოდინში</option>
                          <option value="paid">გადახდილია</option>
                          <option value="failed">ვერ მოხერხდა</option>
                        </select>
                      </label>
                      <label>
                        ადმინის შენიშვნა
                        <input
                          defaultValue={order.adminNote || ""}
                          onBlur={(e) => {
                            const value = e.target.value.trim();
                            if (value !== (order.adminNote || "")) {
                              save(order._id, {
                                status: order.status || "Pending",
                                adminNote: value,
                              });
                            }
                          }}
                          placeholder="მხოლოდ ადმინისთვის"
                        />
                      </label>
                    </div>

                    <div className="admin-actions-row">
                      <button
                        type="button"
                        className="admin-btn ghost"
                        onClick={() => printShippingLabel(order)}
                      >
                        ეტიკეტი
                      </button>
                      <button
                        type="button"
                        className="admin-btn ghost"
                        onClick={() => printInvoice(order)}
                      >
                        ინვოისი / მიღება-ჩაბარება
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
