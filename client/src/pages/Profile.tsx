import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { authService } from "../services/authService";
import API from "../services/api";
import {
  downloadInvoice,
  itemPrice,
  itemTitle,
  payLabel,
  payStatusLabel,
  printInvoice,
  printShippingLabel,
} from "../utils/invoice";
import { useLang } from "../i18n/LanguageContext";
import OrderTracker from "../components/OrderTracker";
import { canCustomerCancel, statusLabel } from "../utils/orderStatus";
import { isValidPersonName, normalizeGePhone } from "../utils/validate";
import SeoHead from "../components/SeoHead";
import { isProfileComplete } from "../lib/authSession";

type Order = {
  _id: string;
  createdAt?: string;
  status?: string;
  totalPrice?: number;
  shippingAddress?: {
    fullName?: string;
    address?: string;
    city?: string;
    phone?: string;
  };
  paymentMethod?: string;
  paymentStatus?: string;
  paymentProvider?: string;
  trackingCode?: string;
  courierName?: string;
  orderItems?: Array<{
    title?: string;
    quantity?: number;
    price?: number;
    imageUrl?: string;
    color?: string;
    product?: { title?: string; price?: number; imageUrl?: string };
  }>;
};

type ProfileSection = "edit" | "orders";

type StoredUser = {
  firstName?: string;
  lastName?: string;
  name?: string;
  email?: string;
  phone?: string;
  address?: string;
  city?: string;
  authProvider?: "local" | "google";
  isVerified?: boolean;
  emailVerified?: boolean;
};

function isEmailVerified(user: StoredUser | null | undefined): boolean {
  if (!user) return false;
  if (user.authProvider === "google") return true;
  if (user.emailVerified === true) return true;
  if (user.isVerified === true) return true;
  return false;
}

function needsSetupNag(user: StoredUser | null | undefined): boolean {
  return !isProfileComplete(user);
}

function readCachedUser(): StoredUser | null {
  try {
    const stored = localStorage.getItem("user");
    return stored ? (JSON.parse(stored) as StoredUser) : null;
  } catch {
    return null;
  }
}

function isEmailLikeName(value: unknown, email?: string): boolean {
  const text = String(value || "").trim();
  if (!text) return true;
  const lower = text.toLowerCase();
  const mail = String(email || "")
    .trim()
    .toLowerCase();
  if (mail && lower === mail) return true;
  if (text.includes("@")) return true;
  if (/gmail|google/i.test(text)) return true;
  return false;
}

function formFromUser(user: StoredUser | null) {
  const email = user?.email || "";
  const safeName = isEmailLikeName(user?.name, email) ? "" : String(user?.name || "").trim();
  const parts = safeName.split(/\s+/).filter(Boolean);
  const firstFromUser = String(user?.firstName || "").trim();
  const lastFromUser = String(user?.lastName || "").trim();
  return {
    // Never seed „სახელი“ from email / email-like name
    firstName: !isEmailLikeName(firstFromUser, email)
      ? firstFromUser
      : parts[0] || "",
    lastName: !isEmailLikeName(lastFromUser, email)
      ? lastFromUser
      : parts.slice(1).join(" ") || "",
    email,
    phone: user?.phone || "",
    address: user?.address || "",
    city: user?.city || "",
  };
}

function FloatField({
  id,
  label,
  name,
  value,
  onChange,
  type = "text",
  autoComplete,
  required,
  disabled,
  placeholder = " ",
}: {
  id: string;
  label: string;
  name: string;
  value: string;
  onChange?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  type?: string;
  autoComplete?: string;
  required?: boolean;
  disabled?: boolean;
  placeholder?: string;
}) {
  return (
    <div className="checkout-float profile-float">
      <input
        id={id}
        type={type}
        name={name}
        value={value}
        onChange={onChange}
        autoComplete={autoComplete}
        required={required}
        disabled={disabled}
        placeholder={placeholder}
      />
      <label htmlFor={id}>{label}</label>
      {!disabled && (
        <span className="profile-float-edit" aria-hidden>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
            <path
              d="M4 20h4.5L19 9.5 14.5 5 4 15.5V20z"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <path
              d="M12.5 6.5l5 5"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </svg>
        </span>
      )}
    </div>
  );
}

export default function Profile() {
  const { t } = useLang();
  const navigate = useNavigate();
  const [params, setSearchParams] = useSearchParams();
  const setupParam = params.get("setup") === "1";
  const [cachedUser, setCachedUser] = useState<StoredUser | null>(() =>
    readCachedUser(),
  );
  const profileIncomplete = needsSetupNag(cachedUser);
  // Ignore stale ?setup=1 when required fields are already filled
  const setup = setupParam && profileIncomplete;
  const section: ProfileSection =
    params.get("tab") === "orders" && !setup ? "orders" : "edit";

  const [ordersLoading, setOrdersLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [verified, setVerified] = useState(() =>
    isEmailVerified(readCachedUser()),
  );
  const [orders, setOrders] = useState<Order[]>([]);
  const [form, setForm] = useState(() => formFromUser(readCachedUser()));

  const setSection = (next: ProfileSection) => {
    const nextParams = new URLSearchParams(params);
    if (next === "orders") nextParams.set("tab", "orders");
    else nextParams.delete("tab");
    // Drop setup flag once profile is complete
    if (!needsSetupNag(cachedUser)) nextParams.delete("setup");
    setSearchParams(nextParams, { replace: true });
  };

  const logout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    window.location.href = "/";
  };

  const load = async () => {
    try {
      let user = readCachedUser();
      try {
        const me = await authService.me();
        user = me.user;
        localStorage.setItem("user", JSON.stringify(user));
      } catch {
        /* keep cached user for instant shell */
      }
      setCachedUser(user);
      setVerified(isEmailVerified(user));
      setForm(formFromUser(user));
      if (params.get("setup") === "1" && !needsSetupNag(user)) {
        const nextParams = new URLSearchParams(params);
        nextParams.delete("setup");
        setSearchParams(nextParams, { replace: true });
      }
      const { data } = await API.get("/orders/myorders");
      setOrders(data || []);
    } catch {
      setMessage("შეკვეთები ვერ ჩაიტვირთა. შესვლა თავიდან სცადე.");
    } finally {
      setOrdersLoading(false);
    }
  };

  useEffect(() => {
    // Clear stale ?setup=1 from cache before /auth/me returns
    if (setupParam && !profileIncomplete) {
      const nextParams = new URLSearchParams(params);
      nextParams.delete("setup");
      setSearchParams(nextParams, { replace: true });
    }
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- mount-only refresh
  }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage("");
    const phone = normalizeGePhone(form.phone);
    if (!isValidPersonName(form.firstName) || !isValidPersonName(form.lastName)) {
      setMessage("სახელი და გვარი უნდა იყოს მინიმუმ 2 ასო, ციფრის გარეშე");
      setSaving(false);
      return;
    }
    if (!phone) {
      setMessage("მიუთითე სწორი ქართული მობილური (599123456)");
      setSaving(false);
      return;
    }
    try {
      const data = await authService.updateProfile({
        firstName: form.firstName,
        lastName: form.lastName,
        phone,
        address: form.address,
        city: form.city,
      });
      localStorage.setItem("user", JSON.stringify(data.user));
      setCachedUser(data.user);
      setVerified(isEmailVerified(data.user));
      setMessage("პროფილი შენახულია");
      if (setupParam) {
        window.setTimeout(() => navigate("/"), 700);
      }
    } catch (err: any) {
      setMessage(err.response?.data?.message || "შენახვა ვერ მოხერხდა");
    } finally {
      setSaving(false);
    }
  };

  const cancelOrder = async (id: string) => {
    if (!window.confirm("გაუქმდეს ეს შეკვეთა?")) return;
    try {
      await API.put(`/orders/${id}/cancel`);
      await load();
    } catch (err: any) {
      alert(err.response?.data?.message || "გაუქმება ვერ მოხერხდა");
    }
  };

  const cleanName = (value: string) => {
    const text = value.trim();
    if (!text || text.includes("@") || /gmail|google/i.test(text)) return "";
    return text;
  };
  const realFirst = cleanName(form.firstName);
  const emailLocal = String(form.email || "")
    .split("@")[0]
    ?.trim();
  // Real first name → „გამარჯობა, {სახელი}“; else email local-part; else bare greeting
  const greeting = realFirst
    ? `გამარჯობა, ${realFirst}`
    : emailLocal
      ? `გამარჯობა, ${emailLocal}`
      : "გამარჯობა!";
  const savedOk = message === "პროფილი შენახულია";

  return (
    <div className="profile-page nbit-slot">
      <SeoHead
        title="პროფილი"
        description="შენი RetroBit პროფილი და შეკვეთები."
        path="/profile"
        noindex
      />

      <h1 className="profile-greeting">{greeting}</h1>

      {setup && (
        <p className="profile-banner">
          დაასრულე პროფილი (გვარი და ტელეფონი) — შემდეგ გადახვალ მთავარ გვერდზე.
        </p>
      )}
      {!verified && (
        <p className="profile-banner">
          დასტურის ბმული გამოგიგზავნეთ მეილზე. ყიდვა შეგიძლია ახლავე — დააკლიკე
          ბმულს როცა მოგივა.
        </p>
      )}

      <div className="profile-layout">
        <aside className="profile-sidebar" aria-label="პროფილის მენიუ">
          <nav className="profile-nav">
            <button
              type="button"
              className={`profile-nav-link${section === "edit" ? " is-active" : ""}`}
              onClick={() => setSection("edit")}
            >
              პროფილი
            </button>
            <button
              type="button"
              className={`profile-nav-link${section === "orders" ? " is-active" : ""}`}
              onClick={() => setSection("orders")}
            >
              შეკვეთები
              {!ordersLoading && orders.length > 0 && (
                <span className="profile-nav-count">{orders.length}</span>
              )}
            </button>
            <Link to="/forgot-password" className="profile-nav-link">
              პაროლი
            </Link>
            <button
              type="button"
              className="profile-nav-link is-logout"
              onClick={logout}
            >
              {t("logout")}
            </button>
          </nav>
        </aside>

        <div className="profile-main">
          {section === "edit" ? (
            <form className="profile-panel" onSubmit={save} autoComplete="off">
              <h2 className="profile-panel-title">პროფილის რედაქტირება</h2>
              {message && (
                <p className={savedOk ? "profile-msg" : "profile-msg is-err"}>
                  {message}
                </p>
              )}
              <div className="profile-fields profile-fields--stack">
                <FloatField
                  id="profile-phone"
                  label="ტელეფონის ნომერი"
                  name="tel"
                  type="tel"
                  autoComplete="tel"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  required
                />
                <FloatField
                  id="profile-email"
                  label="ელ-ფოსტა"
                  name="email"
                  type="email"
                  autoComplete="email"
                  value={form.email}
                  disabled
                />
                <FloatField
                  id="profile-first"
                  label="სახელი"
                  name="given-name"
                  autoComplete="given-name"
                  value={form.firstName}
                  onChange={(e) =>
                    setForm({ ...form, firstName: e.target.value })
                  }
                  required
                />
                <FloatField
                  id="profile-last"
                  label="გვარი"
                  name="family-name"
                  autoComplete="family-name"
                  value={form.lastName}
                  onChange={(e) =>
                    setForm({ ...form, lastName: e.target.value })
                  }
                  required
                />
                <FloatField
                  id="profile-city"
                  label="ქალაქი"
                  name="address-level2"
                  autoComplete="address-level2"
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                />
                <FloatField
                  id="profile-address"
                  label="მისამართი"
                  name="street-address"
                  autoComplete="street-address"
                  value={form.address}
                  onChange={(e) =>
                    setForm({ ...form, address: e.target.value })
                  }
                />
              </div>
              <button type="submit" className="profile-save" disabled={saving}>
                {saving ? "ინახება..." : "განახლება"}
              </button>
            </form>
          ) : (
            <section className="profile-panel profile-orders">
              <h2 className="profile-panel-title">{t("myOrders")}</h2>
              {ordersLoading ? (
                <div className="profile-orders-pending" aria-busy="true">
                  იტვირთება...
                </div>
              ) : orders.length === 0 ? (
                <div className="profile-empty">
                  <p>შეკვეთები ჯერ არ გაქვს.</p>
                  <Link to="/" className="profile-empty-link">
                    კოლექციაში გადასვლა
                  </Link>
                </div>
              ) : null}
              <div className="order-list">
                {!ordersLoading &&
                  orders.map((order) => (
                  <article key={order._id} className="order-card">
                    <div className="order-head">
                      <strong>#{String(order._id).slice(-8)}</strong>
                      <span>{statusLabel(order.status)}</span>
                    </div>
                    <OrderTracker status={order.status} />
                    <p>
                      {order.createdAt
                        ? new Date(order.createdAt).toLocaleString("ka-GE")
                        : ""}
                    </p>
                    {order.trackingCode && (
                      <p>
                        თრექინგი: <strong>{order.trackingCode}</strong>
                        {order.courierName ? ` · ${order.courierName}` : ""}
                      </p>
                    )}
                    <ul>
                      {(order.orderItems || []).map((item, i) => (
                        <li key={i}>
                          {itemTitle(item)} × {item.quantity} —{" "}
                          {(
                            itemPrice(item) * Number(item.quantity || 1)
                          ).toFixed(2)}{" "}
                          ₾
                        </li>
                      ))}
                    </ul>
                    <p className="order-total">
                      სულ {Number(order.totalPrice || 0).toFixed(2)} ₾ ·{" "}
                      {payLabel(order.paymentMethod)} ·{" "}
                      {payStatusLabel(order.paymentStatus)}
                    </p>
                    <div className="order-actions">
                      <Link
                        className="order-btn"
                        to={`/order-success/${order._id}`}
                      >
                        {t("invoice")}
                      </Link>
                      {order.paymentMethod !== "cash" &&
                        order.paymentStatus !== "paid" && (
                          <button
                            type="button"
                            className="order-btn"
                            onClick={async () => {
                              try {
                                const { data } = await API.post(
                                  `/orders/${order._id}/pay`,
                                );
                                if (data.redirectUrl) {
                                  window.location.assign(data.redirectUrl);
                                }
                              } catch (err: unknown) {
                                const ax = err as {
                                  response?: {
                                    data?: { message?: string };
                                  };
                                };
                                alert(
                                  ax.response?.data?.message ||
                                    "ბანკის გადახდა ვერ დაიწყო",
                                );
                              }
                            }}
                          >
                            ბანკით გადახდა
                          </button>
                        )}
                      <button
                        type="button"
                        className="order-btn is-ghost"
                        onClick={() =>
                          printInvoice({
                            ...order,
                            user: {
                              email: form.email,
                              firstName: form.firstName,
                              lastName: form.lastName,
                            },
                          })
                        }
                      >
                        ინვოისი
                      </button>
                      <button
                        type="button"
                        className="order-btn is-ghost"
                        onClick={() => printShippingLabel(order)}
                      >
                        ეტიკეტი
                      </button>
                      <button
                        type="button"
                        className="order-btn is-ghost"
                        onClick={() =>
                          downloadInvoice({
                            ...order,
                            user: {
                              email: form.email,
                              firstName: form.firstName,
                              lastName: form.lastName,
                            },
                          })
                        }
                      >
                        {t("downloadInvoice")}
                      </button>
                      {canCustomerCancel(order.status) && (
                        <button
                          type="button"
                          className="order-btn is-danger"
                          onClick={() => cancelOrder(order._id)}
                        >
                          {t("cancelOrder")}
                        </button>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
