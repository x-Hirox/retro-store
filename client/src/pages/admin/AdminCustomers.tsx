import { useEffect, useState } from "react";
import API from "../../services/api";
import AdminSaveBanner from "../../components/AdminSaveBanner";
import { authService } from "../../services/authService";
import { saveErrorMessage, type AdminSaveStatus } from "../../utils/adminSave";

type Customer = {
  _id: string;
  email: string;
  name?: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
  city?: string;
  address?: string;
  role?: string;
  isVerified?: boolean;
  createdAt?: string;
  store_credit_balance?: number;
};

export default function AdminCustomers() {
  const [users, setUsers] = useState<Customer[]>([]);
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);
  const [mailStatus, setMailStatus] = useState<AdminSaveStatus | null>(null);

  useEffect(() => {
    API.get("/auth/users")
      .then((res) => setUsers(res.data))
      .catch(() => setUsers([]))
      .finally(() => setLoading(false));
  }, []);

  const filtered = users.filter((u) => {
    const hay = `${u.email} ${u.name} ${u.firstName} ${u.lastName} ${u.phone} ${u.city}`.toLowerCase();
    return hay.includes(q.toLowerCase());
  });

  return (
    <div>
      <div className="admin-toolbar">
        <input
          className="admin-search"
          placeholder="მომხმარებლის ძებნა..."
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <span className="admin-muted">{filtered.length} ანგარიში</span>
        <button
          type="button"
          className="admin-btn"
          onClick={async () => {
            if (!window.confirm("სატესტო მეილი გაიგზავნოს შენს Gmail-ზე?")) return;
            setMailStatus({ kind: "ok", text: "იგზავნება..." });
            try {
              const data = await authService.testMail();
              setMailStatus({
                kind: "ok",
                text: data.message || "სატესტო მეილი გაიგზავნა",
              });
            } catch (err: unknown) {
              setMailStatus({ kind: "err", text: saveErrorMessage(err) });
            }
          }}
        >
          სატესტო მეილი ჩემს მეილზე
        </button>
      </div>
      <AdminSaveBanner status={mailStatus} />
      {loading ? (
        <p className="admin-muted">იტვირთება...</p>
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>სახელი</th>
                <th>ელ-ფოსტა</th>
                <th>ტელეფონი</th>
                <th>ქალაქი</th>
                <th>სტატუსი</th>
                <th>კრედიტი</th>
                <th>როლი</th>
                <th>რეგისტრაცია</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((u) => (
                <tr key={u._id}>
                  <td>
                    {`${u.firstName || ""} ${u.lastName || ""}`.trim() ||
                      u.name ||
                      "—"}
                  </td>
                  <td>{u.email}</td>
                  <td>{u.phone || "—"}</td>
                  <td>{u.city || "—"}</td>
                  <td>{u.isVerified ? "აქტიური" : "ელოდება აქტივაციას"}</td>
                  <td>{Number(u.store_credit_balance || 0).toFixed(2)} ₾</td>
                  <td>{u.role === "admin" ? "ადმინი" : "კლიენტი"}</td>
                  <td>
                    {u.createdAt
                      ? new Date(u.createdAt).toLocaleDateString("ka-GE")
                      : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
