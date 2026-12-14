import { useEffect, useMemo, useState } from "react";
import AdminSaveBanner from "../../components/AdminSaveBanner";
import {
  createInvoice,
  deleteInvoice,
  listInvoices,
  updateInvoice,
  type AdminInvoice,
  type InvoiceLineItem,
  type InvoicePayload,
} from "../../services/invoiceService";
import {
  adminInvoiceHtml,
  downloadAdminInvoice,
  printAdminInvoice,
} from "../../utils/adminInvoicePrint";
import { payStatusLabel } from "../../utils/invoice";
import { saveErrorMessage, type AdminSaveStatus } from "../../utils/adminSave";

type Draft = {
  id: string | null;
  invoiceNumber: string;
  customerName: string;
  phone: string;
  email: string;
  taxId: string;
  shippingFee: string;
  paymentStatus: AdminInvoice["paymentStatus"];
  paymentMethod: string;
  notes: string;
  lineItems: InvoiceLineItem[];
  source: "manual" | "order";
};

const emptyLine = (): InvoiceLineItem => ({
  name: "",
  quantity: 1,
  unitPrice: 0,
});

function toDraft(inv?: AdminInvoice | null): Draft {
  if (!inv) {
    return {
      id: null,
      invoiceNumber: "",
      customerName: "",
      phone: "",
      email: "",
      taxId: "",
      shippingFee: "0",
      paymentStatus: "unpaid",
      paymentMethod: "",
      notes: "",
      lineItems: [emptyLine()],
      source: "manual",
    };
  }
  return {
    id: inv._id,
    invoiceNumber: inv.invoiceNumber || "",
    customerName: inv.customerName || "",
    phone: inv.phone || "",
    email: inv.email || "",
    taxId: inv.taxId || "",
    shippingFee: String(inv.shippingFee ?? 0),
    paymentStatus: inv.paymentStatus || "unpaid",
    paymentMethod: inv.paymentMethod || "",
    notes: inv.notes || "",
    lineItems: inv.lineItems?.length
      ? inv.lineItems.map((row) => ({ ...row }))
      : [emptyLine()],
    source: inv.source || "manual",
  };
}

function draftPayload(draft: Draft): InvoicePayload {
  return {
    invoiceNumber: draft.invoiceNumber.trim() || undefined,
    customerName: draft.customerName.trim(),
    phone: draft.phone.trim(),
    email: draft.email.trim(),
    taxId: draft.taxId.trim(),
    shippingFee: Number(draft.shippingFee) || 0,
    paymentStatus: draft.paymentStatus,
    paymentMethod: draft.paymentMethod.trim(),
    notes: draft.notes.trim(),
    lineItems: draft.lineItems
      .map((row) => ({
        name: row.name.trim(),
        quantity: Math.max(1, Number(row.quantity) || 1),
        unitPrice: Number(row.unitPrice) || 0,
      }))
      .filter((row) => row.name),
    orderId:
      draft.id?.startsWith("order:") ? draft.id.slice("order:".length) : null,
  };
}

function asPrintable(draft: Draft, saved?: AdminInvoice | null): AdminInvoice {
  const lines = draftPayload(draft).lineItems;
  const shippingFee = Number(draft.shippingFee) || 0;
  const itemsSubtotal = lines.reduce(
    (s, r) => s + r.quantity * r.unitPrice,
    0,
  );
  return {
    _id: draft.id || saved?._id || "preview",
    source: draft.source,
    invoiceNumber: draft.invoiceNumber || saved?.invoiceNumber || "DRAFT",
    customerName: draft.customerName,
    phone: draft.phone,
    email: draft.email,
    taxId: draft.taxId,
    lineItems: lines,
    shippingFee,
    itemsSubtotal,
    totalPrice: itemsSubtotal + shippingFee,
    paymentStatus: draft.paymentStatus,
    paymentMethod: draft.paymentMethod,
    notes: draft.notes,
    createdAt: saved?.createdAt || new Date().toISOString(),
  };
}

export default function AdminInvoices() {
  const [items, setItems] = useState<AdminInvoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [draft, setDraft] = useState<Draft>(toDraft());
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<AdminSaveStatus | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);

  const refresh = async () => {
    const list = await listInvoices();
    setItems(list);
    return list;
  };

  useEffect(() => {
    refresh()
      .catch((err) => setStatus({ kind: "err", text: saveErrorMessage(err) }))
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return items;
    return items.filter((inv) => {
      const hay = [
        inv.invoiceNumber,
        inv.customerName,
        inv.phone,
        inv.email,
        inv.taxId,
        inv.notes,
        inv.source,
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(needle);
    });
  }, [items, q]);

  const openNew = () => {
    setDraft(toDraft());
    setEditing(true);
    setPreviewOpen(false);
    setStatus(null);
  };

  const openEdit = (inv: AdminInvoice) => {
    setDraft(toDraft(inv));
    setEditing(true);
    setPreviewOpen(false);
    setStatus(null);
  };

  return (
    <div className="admin-invoices">
      <div className="admin-toolbar">
        <input
          className="admin-search"
          placeholder="ძებნა: ნომერი, სახელი, ტელ, ელფოსტა..."
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <span className="admin-muted">{filtered.length} ინვოისი</span>
        <button type="button" className="admin-btn" onClick={openNew}>
          ახალი ინვოისი
        </button>
      </div>

      <AdminSaveBanner status={status} />

      {editing ? (
        <form
          className="admin-panel-card admin-invoice-editor"
          onSubmit={async (e) => {
            e.preventDefault();
            setSaving(true);
            setStatus(null);
            try {
              const payload = draftPayload(draft);
              if (!payload.customerName) {
                setStatus({ kind: "err", text: "მყიდველის სახელი აუცილებელია" });
                return;
              }
              if (!payload.lineItems.length) {
                setStatus({
                  kind: "err",
                  text: "დაამატე მინიმუმ ერთი პროდუქტი",
                });
                return;
              }
              let saved: AdminInvoice;
              if (draft.id) {
                saved = await updateInvoice(draft.id, payload);
              } else {
                saved = await createInvoice(payload);
              }
              await refresh();
              setDraft(toDraft(saved));
              setStatus({ kind: "ok", text: "ინვოისი შენახულია." });
            } catch (err) {
              setStatus({ kind: "err", text: saveErrorMessage(err) });
            } finally {
              setSaving(false);
            }
          }}
        >
          <div className="admin-form-head">
            <h3>{draft.id ? "ინვოისის რედაქტირება" : "ახალი ინვოისი"}</h3>
            <button
              type="button"
              className="admin-btn ghost"
              onClick={() => {
                setEditing(false);
                setPreviewOpen(false);
              }}
            >
              სიაზე დაბრუნება
            </button>
          </div>

          <div className="admin-invoice-grid">
            <label className="admin-field">
              <span>ინვოისის ნომერი</span>
              <input
                value={draft.invoiceNumber}
                onChange={(e) =>
                  setDraft({ ...draft, invoiceNumber: e.target.value })
                }
                placeholder="ავტო, თუ ცარიელია"
              />
            </label>
            <label className="admin-field">
              <span>მყიდველის სახელი</span>
              <input
                value={draft.customerName}
                onChange={(e) =>
                  setDraft({ ...draft, customerName: e.target.value })
                }
                required
              />
            </label>
            <label className="admin-field">
              <span>ტელეფონი</span>
              <input
                value={draft.phone}
                onChange={(e) => setDraft({ ...draft, phone: e.target.value })}
              />
            </label>
            <label className="admin-field">
              <span>ელფოსტა</span>
              <input
                value={draft.email}
                onChange={(e) => setDraft({ ...draft, email: e.target.value })}
              />
            </label>
            <label className="admin-field">
              <span>პირადი ნომერი / საიდენტ. კოდი</span>
              <input
                value={draft.taxId}
                onChange={(e) => setDraft({ ...draft, taxId: e.target.value })}
              />
            </label>
            <label className="admin-field">
              <span>მიტანის საფასური (₾)</span>
              <input
                type="number"
                min={0}
                step="0.01"
                value={draft.shippingFee}
                onChange={(e) =>
                  setDraft({ ...draft, shippingFee: e.target.value })
                }
              />
            </label>
            <label className="admin-field">
              <span>გადახდის სტატუსი</span>
              <select
                value={draft.paymentStatus}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    paymentStatus: e.target
                      .value as AdminInvoice["paymentStatus"],
                  })
                }
              >
                <option value="unpaid">გადაუხდელი</option>
                <option value="pending">მოლოდინში</option>
                <option value="paid">გადახდილია</option>
                <option value="failed">ვერ მოხერხდა</option>
              </select>
            </label>
            <label className="admin-field">
              <span>გადახდის მეთოდი</span>
              <input
                value={draft.paymentMethod}
                onChange={(e) =>
                  setDraft({ ...draft, paymentMethod: e.target.value })
                }
                placeholder="card / cash / ..."
              />
            </label>
          </div>

          <h4>პროდუქტები</h4>
          <div className="admin-invoice-lines">
            {draft.lineItems.map((row, index) => (
              <div key={index} className="admin-invoice-line">
                <input
                  placeholder="დასახელება"
                  value={row.name}
                  onChange={(e) => {
                    const lineItems = [...draft.lineItems];
                    lineItems[index] = { ...row, name: e.target.value };
                    setDraft({ ...draft, lineItems });
                  }}
                  required
                />
                <input
                  type="number"
                  min={1}
                  value={row.quantity}
                  onChange={(e) => {
                    const lineItems = [...draft.lineItems];
                    lineItems[index] = {
                      ...row,
                      quantity: Number(e.target.value) || 1,
                    };
                    setDraft({ ...draft, lineItems });
                  }}
                  aria-label="რაოდენობა"
                />
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={row.unitPrice}
                  onChange={(e) => {
                    const lineItems = [...draft.lineItems];
                    lineItems[index] = {
                      ...row,
                      unitPrice: Number(e.target.value) || 0,
                    };
                    setDraft({ ...draft, lineItems });
                  }}
                  aria-label="ფასი"
                />
                <button
                  type="button"
                  className="admin-btn ghost"
                  onClick={() => {
                    const lineItems = draft.lineItems.filter(
                      (_, i) => i !== index,
                    );
                    setDraft({
                      ...draft,
                      lineItems: lineItems.length ? lineItems : [emptyLine()],
                    });
                  }}
                >
                  ×
                </button>
              </div>
            ))}
            <button
              type="button"
              className="admin-btn ghost"
              onClick={() =>
                setDraft({
                  ...draft,
                  lineItems: [...draft.lineItems, emptyLine()],
                })
              }
            >
              + ხაზი
            </button>
          </div>

          <label className="admin-field">
            <span>შენიშვნა</span>
            <textarea
              rows={3}
              value={draft.notes}
              onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
            />
          </label>

          <div className="admin-flow" style={{ marginTop: 12 }}>
            <button type="submit" className="admin-btn" disabled={saving}>
              {saving ? "ინახება..." : "შენახვა"}
            </button>
            <button
              type="button"
              className="admin-btn ghost"
              onClick={() => setPreviewOpen(true)}
            >
              გადახედვა / ბეჭდვა
            </button>
            <button
              type="button"
              className="admin-btn ghost"
              onClick={() => downloadAdminInvoice(asPrintable(draft))}
            >
              HTML ჩამოტვირთვა
            </button>
          </div>

          {previewOpen ? (
            <div className="admin-invoice-preview">
              <div className="admin-flow" style={{ marginBottom: 8 }}>
                <button
                  type="button"
                  className="admin-btn"
                  onClick={() => printAdminInvoice(asPrintable(draft))}
                >
                  ბეჭდვა / PDF
                </button>
                <button
                  type="button"
                  className="admin-btn ghost"
                  onClick={() => setPreviewOpen(false)}
                >
                  დახურვა
                </button>
              </div>
              <iframe
                title="invoice-preview"
                className="admin-invoice-frame"
                srcDoc={adminInvoiceHtml(asPrintable(draft))}
              />
            </div>
          ) : null}
        </form>
      ) : loading ? (
        <p className="admin-muted">იტვირთება...</p>
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>ნომერი</th>
                <th>წყარო</th>
                <th>მყიდველი</th>
                <th>ჯამი</th>
                <th>გადახდა</th>
                <th>თარიღი</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {filtered.map((inv) => (
                <tr key={inv._id}>
                  <td>
                    <strong>#{inv.invoiceNumber}</strong>
                  </td>
                  <td>{inv.source === "order" ? "შეკვეთა" : "მანუალური"}</td>
                  <td>
                    <div>{inv.customerName}</div>
                    <div className="admin-muted">{inv.phone || inv.email}</div>
                  </td>
                  <td>{Number(inv.totalPrice || 0).toFixed(2)} ₾</td>
                  <td>{payStatusLabel(inv.paymentStatus)}</td>
                  <td>
                    {inv.createdAt
                      ? new Date(inv.createdAt).toLocaleString("ka-GE")
                      : "—"}
                  </td>
                  <td>
                    <div className="admin-flow">
                      <button
                        type="button"
                        className="admin-btn ghost"
                        onClick={() => openEdit(inv)}
                      >
                        რედაქტირება
                      </button>
                      <button
                        type="button"
                        className="admin-btn ghost"
                        onClick={() => printAdminInvoice(inv)}
                      >
                        ბეჭდვა
                      </button>
                      {inv.source === "manual" ||
                      (inv.editable && !String(inv._id).startsWith("order:")) ? (
                        <button
                          type="button"
                          className="admin-btn danger"
                          onClick={async () => {
                            if (
                              !window.confirm(
                                `წავშალოთ ინვოისი #${inv.invoiceNumber}?`,
                              )
                            ) {
                              return;
                            }
                            try {
                              await deleteInvoice(inv._id);
                              await refresh();
                              setStatus({ kind: "ok", text: "წაიშალა." });
                            } catch (err) {
                              setStatus({
                                kind: "err",
                                text: saveErrorMessage(err),
                              });
                            }
                          }}
                        >
                          წაშლა
                        </button>
                      ) : null}
                    </div>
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
