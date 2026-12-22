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
import {
  isRegionalShippingZone,
  resolvedShippingFee,
} from "../../utils/shipping";
import AdminSaveBanner from "../../components/AdminSaveBanner";
import { saveErrorMessage, type AdminSaveStatus } from "../../utils/adminSave";

type BuyerPrior = {
  total: number;
  delivered: number;
  cancelled: number;
};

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
  buyerPrior?: BuyerPrior;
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

const ORDERS_SEARCH_PLACEHOLDER =
  "ძებნა: სახელი, ტელეფონი, მისამართი, ქალაქი, შეკვეთის ID, თრექინგი, ელფოსტა, პროდუქტი";

function priorLabel(prior?: BuyerPrior) {
  const total = Number(prior?.total || 0);
  const delivered = Number(prior?.delivered || 0);
  const cancelled = Number(prior?.cancelled || 0);
  return `წინა (ტელ/მისამართი): სულ ${total} · ჩაბარებული ${delivered} · გაუქმებული/დაბრუნებული ${cancelled}`;
}

function shippingLine(order: AdminOrder) {
  const { fee, meta, zone } = resolvedShippingFee({
    shippingFee: order.shippingFee,
    shippingZone: order.shippingZone,
    city: order.shippingAddress?.city,
  });
  return { fee, meta, zone };
}

/** One-line COD vs zone cue for the order card header. */
function codZoneCue(order: AdminOrder) {
  if (order.paymentMethod !== "cash") return null;
  const { zone, fee } = shippingLine(order);
  if (isRegionalShippingZone(zone)) {
    return `რეგიონი COD · მიტანა ${fee.toFixed(0)} ₾ (შეიძლება წინასწარ)`;
  }
  return `თბილისი COD · მიტანა ${fee.toFixed(0)} ₾ · გადახდა კურიერზე`;
}

const FILTERS = [
  "all",
  "PendingConfirmation",
  ...PIPELINE,
  "Cancelled",
] as const;

type OrderDraft = {
  orderId: string;
  status: string;
  trackingCode: string;
  courierName: string;
  paymentStatus: string;
  adminNote: string;
};

function draftFromOrder(order: AdminOrder): OrderDraft {
  return {
    orderId: order._id,
    status: order.status || "Pending",
    trackingCode: order.trackingCode || "",
    courierName: order.courierName || "",
    paymentStatus: order.paymentStatus || "unpaid",
    adminNote: order.adminNote || "",
  };
}

export default function AdminOrders({ initialStatus = "all" }: { initialStatus?: string }) {
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState(initialStatus || "all");
  const [q, setQ] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [draft, setDraft] = useState<OrderDraft | null>(null);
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

  const closePanel = () => {
    setOpenId(null);
    setDraft(null);
  };

  const openPanel = (order: AdminOrder) => {
    setOpenId(order._id);
    setDraft(draftFromOrder(order));
  };

  const selectedOrder = useMemo(
    () => (openId ? orders.find((row) => row._id === openId) || null : null),
    [orders, openId],
  );

  useEffect(() => {
    if (!openId) {
      setDraft(null);
      return;
    }
    if (!selectedOrder) return;
    setDraft((prev) => {
      const nextPay = selectedOrder.paymentStatus || "unpaid";
      if (!prev || prev.orderId !== openId) return draftFromOrder(selectedOrder);
      if (prev.paymentStatus !== nextPay) {
        return { ...prev, paymentStatus: nextPay };
      }
      return prev;
    });
  }, [openId, selectedOrder]);

  const save = async (
    id: string,
    body: Record<string, string>,
  ) => {
    setBusy(id);
    setStatusMsg(null);
    try {
      const { data } = await API.put(`/orders/${id}/status`, body);
      setOrders((prev) => prev.map((o) => (o._id === id ? { ...o, ...data } : o)));
      setDraft((prev) =>
        prev?.orderId === id ? draftFromOrder({ ...data, _id: id }) : prev,
      );
      setStatusMsg({ kind: "ok", text: "შეკვეთა განახლდა" });
      return true;
    } catch (err: unknown) {
      setStatusMsg({ kind: "err", text: saveErrorMessage(err) });
      return false;
    } finally {
      setBusy(null);
    }
  };

  const saveDraft = async (id: string, current: OrderDraft) => {
    const live = orders.find((row) => row._id === id);
    const paymentStatus =
      live?.paymentStatus === "paid" ? "paid" : current.paymentStatus;
    await save(id, {
      status: current.status,
      trackingCode: current.trackingCode.trim(),
      courierName: current.courierName.trim(),
      paymentStatus,
      adminNote: current.adminNote.trim(),
    });
  };

  return (
    <div>
      <AdminSaveBanner status={statusMsg} />
      <div className="admin-toolbar">
        <input
          className="admin-search admin-orders-search"
          placeholder={ORDERS_SEARCH_PLACEHOLDER}
          title={ORDERS_SEARCH_PLACEHOLDER}
          aria-label={ORDERS_SEARCH_PLACEHOLDER}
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
            const ship = shippingLine(order);
            const codCue = codZoneCue(order);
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
                          · დასადასტურებელი (ტელეფონი)
                        </span>
                      ) : null}
                    </p>
                    <p className="admin-order-facts">
                      <span>
                        <b>გადახდა:</b> {payLabel(order.paymentMethod)} ·{" "}
                        {payStatusLabel(order.paymentStatus)}
                      </span>
                      <span aria-hidden> · </span>
                      <span>
                        <b>ზონა:</b> {ship.meta.label} · მიტანა{" "}
                        {ship.fee.toFixed(0)} ₾
                      </span>
                      <span aria-hidden> · </span>
                      <span>
                        <b>დადასტურება:</b>{" "}
                        {order.status === "PendingConfirmation"
                          ? "ელოდება ტელეფონით დადასტურებას"
                          : statusLabel(order.status)}
                      </span>
                    </p>
                    {codCue ? (
                      <p
                        className="admin-cod-cue"
                        style={{
                          color:
                            order.status === "PendingConfirmation"
                              ? STATUS_COLOR.PendingConfirmation
                              : "#6b7280",
                        }}
                      >
                        {codCue}
                      </p>
                    ) : null}
                    <p className="admin-muted" style={{ margin: "4px 0 0" }}>
                      ტელ:{" "}
                      {order.shippingAddress?.phone || order.user?.phone || "—"}
                      {" · "}
                      {order.shippingAddress?.address || "—"}
                      {order.shippingAddress?.city
                        ? `, ${order.shippingAddress.city}`
                        : ""}
                    </p>
                    <p
                      className="admin-muted admin-buyer-prior"
                      style={{ margin: "4px 0 0" }}
                      title="იგივე ტელეფონი ან მისამართი — მყიდველის რისკი"
                    >
                      {priorLabel(order.buyerPrior)}
                    </p>
                    <small>
                      {order.createdAt
                        ? new Date(order.createdAt).toLocaleString("ka-GE")
                        : ""}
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
                      onClick={() => (open ? closePanel() : openPanel(order))}
                    >
                      {open ? "დახურვა" : "მართვა"}
                    </button>
                  </div>
                </header>

                <OrderTracker status={order.status} />

                {open && draft?.orderId === order._id && (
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
                        <b>გადახდის მეთოდი:</b> {payLabel(order.paymentMethod)} ·{" "}
                        {payStatusLabel(order.paymentStatus)}
                      </div>
                      <div>
                        <b>დადასტურების სტატუსი:</b>{" "}
                        {order.status === "PendingConfirmation"
                          ? "დასადასტურებელი — ელოდება ტელეფონით/შეტყობინებით"
                          : statusLabel(order.status)}
                      </div>
                      <div>
                        <b>მიწოდების ზონა / მიტანა:</b>{" "}
                        {(() => {
                          const { fee, meta, zone } = shippingLine(order);
                          const regional = isRegionalShippingZone(zone);
                          return `${meta.label} · ${fee.toFixed(0)} ₾ · ${meta.eta}${
                            order.paymentMethod === "cash"
                              ? regional
                                ? " · COD რეგიონი (მიტანა შეიძლება წინასწარ)"
                                : " · COD თბილისი (გადახდა კურიერზე)"
                              : ""
                          }`;
                        })()}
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
                      <div title="იგივე ტელეფონი ან მისამართი — მყიდველის რისკი">
                        <b>წინა შეკვეთები:</b> სულ{" "}
                        {Number(order.buyerPrior?.total || 0)} · ჩაბარებული{" "}
                        {Number(order.buyerPrior?.delivered || 0)} ·
                        გაუქმებული/დაბრუნებული{" "}
                        {Number(order.buyerPrior?.cancelled || 0)}
                      </div>
                      {order.user?.email ? (
                        <div>
                          <b>ელფოსტა:</b> {order.user.email}
                        </div>
                      ) : null}
                    </div>

                    <div className="admin-flow">
                      {order.status === "PendingConfirmation" ? (
                        <>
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
                          <span className="admin-muted">
                            ჯერ დაადასტურე — გაგზავნა და მარაგის ჩამოჭრა
                            დადასტურების შემდეგ.
                          </span>
                        </>
                      ) : (
                        PIPELINE.map((step) => (
                          <button
                            key={step}
                            type="button"
                            disabled={busy === order._id}
                            className={draft.status === step ? "on" : ""}
                            onClick={() =>
                              setDraft((prev) =>
                                prev ? { ...prev, status: step } : prev,
                              )
                            }
                          >
                            {statusLabel(step)}
                          </button>
                        ))
                      )}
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
                          value={draft.trackingCode}
                          onChange={(e) =>
                            setDraft((prev) =>
                              prev
                                ? { ...prev, trackingCode: e.target.value }
                                : prev,
                            )
                          }
                          placeholder="მაგ: GEO123456"
                        />
                      </label>
                      <label>
                        კურიერი
                        <input
                          value={draft.courierName}
                          onChange={(e) =>
                            setDraft((prev) =>
                              prev
                                ? { ...prev, courierName: e.target.value }
                                : prev,
                            )
                          }
                          placeholder="მაგ: Wolt / Glovo / საკურიერო"
                        />
                      </label>
                      <label>
                        გადახდა
                        <select
                          value={
                            order.paymentStatus === "paid"
                              ? "paid"
                              : draft.paymentStatus ||
                                order.paymentStatus ||
                                "unpaid"
                          }
                          disabled={order.paymentStatus === "paid"}
                          onChange={(e) =>
                            setDraft((prev) =>
                              prev
                                ? { ...prev, paymentStatus: e.target.value }
                                : prev,
                            )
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
                          value={draft.adminNote}
                          onChange={(e) =>
                            setDraft((prev) =>
                              prev
                                ? { ...prev, adminNote: e.target.value }
                                : prev,
                            )
                          }
                          placeholder="მხოლოდ ადმინისთვის"
                        />
                      </label>
                    </div>

                    <div className="admin-actions-row">
                      <button
                        type="button"
                        className="admin-btn primary"
                        disabled={busy === order._id}
                        onClick={() => saveDraft(order._id, draft)}
                      >
                        {busy === order._id ? "ინახება..." : "შენახვა"}
                      </button>
                      <button
                        type="button"
                        className="admin-btn ghost"
                        disabled={busy === order._id}
                        onClick={closePanel}
                      >
                        დახურვა
                      </button>
                      <button
                        type="button"
                        className="admin-btn ghost"
                        title="ბეჭდვა: Shipping Label სტიკერი (ბრაუზერის Print)"
                        onClick={() => printShippingLabel(order)}
                      >
                        Shipping Label (სტიკერი)
                      </button>
                      <button
                        type="button"
                        className="admin-btn ghost"
                        title="ბეჭდვა: A4 ინვოისი + მიღება-ჩაბარების აქტი"
                        onClick={() => printInvoice(order)}
                      >
                        ინვოისი + მიღება-ჩაბარების აქტი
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
