import { useEffect, useState } from "react";
import API from "../../services/api";
import AdminSaveBanner from "../../components/AdminSaveBanner";
import { saveErrorMessage, type AdminSaveStatus } from "../../utils/adminSave";

type SellQuote = {
  _id: string;
  name: string;
  phone: string;
  email?: string;
  city?: string;
  payout?: string;
  comment?: string;
  status?: "pending" | "approved";
  creditAmount?: number;
  creditedEmail?: string;
  items?: { brand?: string; name?: string; condition?: string; qty?: number }[];
  createdAt?: string;
};

export default function AdminSellQuotes() {
  const [quotes, setQuotes] = useState<SellQuote[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [status, setStatus] = useState<AdminSaveStatus | null>(null);
  const [drafts, setDrafts] = useState<Record<string, { email: string; amount: string }>>(
    {},
  );

  const load = () => {
    setLoading(true);
    API.get("/content/sell-quotes")
      .then((res) => {
        const items = Array.isArray(res.data) ? (res.data as SellQuote[]) : [];
        setQuotes(items);
        setDrafts((prev) => {
          const next = { ...prev };
          for (const quote of items) {
            if (!next[quote._id]) {
              next[quote._id] = {
                email: quote.email || "",
                amount: "",
              };
            }
          }
          return next;
        });
      })
      .catch(() => setQuotes([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const approve = async (quote: SellQuote) => {
    const draft = drafts[quote._id] || { email: quote.email || "", amount: "" };
    setBusyId(quote._id);
    setStatus(null);
    try {
      await API.post(`/content/sell-quotes/${quote._id}/approve`, {
        email: draft.email,
        creditAmount: Number(draft.amount),
      });
      setStatus({ kind: "ok", text: "მოთხოვნა დამტკიცდა და კრედიტი ჩაირიცხა" });
      load();
    } catch (err: unknown) {
      setStatus({ kind: "err", text: saveErrorMessage(err) });
    } finally {
      setBusyId("");
    }
  };

  return (
    <section style={{ marginTop: 28 }}>
      <h3 style={{ color: "#38bdf8", margin: "0 0 8px" }}>გაყიდვის მოთხოვნები</h3>
      <p className="admin-muted" style={{ margin: "0 0 12px" }}>
        დამტკიცებისას მიუთითე ანგარიშის ელფოსტა და ჩასარიცხი მაღაზიის კრედიტი.
        კრედიტი გამოჩნდება მომხმარებლის ბალანსზე და შეიძლება დაიხარჯოს კალათაში /
        checkout-ზე.
      </p>
      <AdminSaveBanner status={status} />
      {loading ? (
        <p className="admin-muted">იტვირთება...</p>
      ) : quotes.length === 0 ? (
        <p className="admin-muted">მოთხოვნები ჯერ არ არის.</p>
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>მომხმარებელი</th>
                <th>ნივთები</th>
                <th>გადახდა</th>
                <th>სტატუსი</th>
                <th>კრედიტი</th>
              </tr>
            </thead>
            <tbody>
              {quotes.map((quote) => {
                const draft = drafts[quote._id] || {
                  email: quote.email || "",
                  amount: "",
                };
                const approved = quote.status === "approved";
                return (
                  <tr key={quote._id}>
                    <td>
                      <strong>{quote.name}</strong>
                      <div className="admin-muted">{quote.phone}</div>
                      <div className="admin-muted">{quote.email || "ელფოსტა არაა"}</div>
                    </td>
                    <td>
                      {(quote.items || [])
                        .map(
                          (item) =>
                            `${item.brand || ""} ${item.name || ""} ×${item.qty || 1}`,
                        )
                        .join(", ")}
                    </td>
                    <td>{quote.payout || "cash"}</td>
                    <td>{approved ? "დამტკიცებული" : "მოლოდინში"}</td>
                    <td>
                      {approved ? (
                        <span>
                          {Number(quote.creditAmount || 0).toFixed(2)} ₾
                          {quote.creditedEmail ? ` · ${quote.creditedEmail}` : ""}
                        </span>
                      ) : (
                        <div style={{ display: "grid", gap: 6, minWidth: 180 }}>
                          <input
                            type="email"
                            placeholder="ანგარიშის ელფოსტა"
                            value={draft.email}
                            onChange={(e) =>
                              setDrafts((prev) => ({
                                ...prev,
                                [quote._id]: { ...draft, email: e.target.value },
                              }))
                            }
                          />
                          <input
                            type="number"
                            min={0.01}
                            step="0.01"
                            placeholder="თანხა ₾"
                            value={draft.amount}
                            onChange={(e) =>
                              setDrafts((prev) => ({
                                ...prev,
                                [quote._id]: { ...draft, amount: e.target.value },
                              }))
                            }
                          />
                          <button
                            type="button"
                            className="admin-btn"
                            disabled={busyId === quote._id}
                            onClick={() => approve(quote)}
                          >
                            {busyId === quote._id
                              ? "ინახება..."
                              : "დამტკიცება და კრედიტი"}
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
