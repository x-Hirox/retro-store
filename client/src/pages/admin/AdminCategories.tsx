import { useEffect, useState, type CSSProperties } from "react";
import type { ICategory } from "../../types";
import {
  createCategory,
  deleteCategory,
  getCategories,
  updateCategory,
} from "../../services/categoryService";
import AdminSaveBanner from "../../components/AdminSaveBanner";
import { saveErrorMessage, type AdminSaveStatus } from "../../utils/adminSave";
import { isGiftCategory } from "../../utils/categoryMatch";

const inputStyle: CSSProperties = {
  padding: "10px",
  borderRadius: "6px",
  border: "1px solid var(--admin-border-strong, var(--border-strong))",
  background: "var(--admin-input-bg, var(--surface))",
  color: "var(--admin-text, var(--text-h))",
  width: "100%",
  boxSizing: "border-box",
};

const emptyForm = {
  name: "",
  nameEn: "",
  slug: "",
  order: "0",
  showInHeader: true,
  isGift: false,
};

export default function AdminCategories() {
  const [items, setItems] = useState<ICategory[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saveStatus, setSaveStatus] = useState<AdminSaveStatus | null>(null);
  const [saving, setSaving] = useState(false);

  const load = () =>
    getCategories()
      .then((list) =>
        setItems(
          [...list].sort(
            (a, b) =>
              (a.order ?? 0) - (b.order ?? 0) ||
              String(a.name).localeCompare(String(b.name)),
          ),
        ),
      )
      .catch(() => setItems([]));

  useEffect(() => {
    load();
  }, []);

  const reset = () => {
    setEditingId(null);
    setForm(emptyForm);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !(form.slug.trim() || form.name.trim())) {
      setSaveStatus({ kind: "err", text: "სახელი და სლაგი სავალდებულოა" });
      return;
    }
    setSaving(true);
    setSaveStatus(null);
    try {
      const payload = {
        name: form.name.trim(),
        nameEn: form.nameEn.trim() || form.name.trim(),
        slug: form.slug.trim() || form.name.trim(),
        order: Math.max(0, Math.floor(Number(form.order) || 0)),
        showInHeader: form.showInHeader,
        isGift: form.isGift,
      };
      if (editingId) {
        await updateCategory(editingId, payload);
      } else {
        await createCategory(payload);
      }
      reset();
      await load();
      setSaveStatus({
        kind: "ok",
        text: editingId ? "კატეგორია შენახულია" : "კატეგორია დამატებულია",
      });
    } catch (err) {
      setSaveStatus({ kind: "err", text: saveErrorMessage(err) });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="admin-form" style={{ borderColor: "var(--admin-border, var(--border))" }}>
      <div className="admin-form-head">
        <h3 style={{ color: "#38bdf8" }}>
          {editingId ? "კატეგორიის რედაქტირება" : "ახალი კატეგორია"}
        </h3>
      </div>
      <p className="admin-muted" style={{ margin: "0 0 12px" }}>
        აქ დაამატე ახალი კატეგორია (მაგ. ტექნიკა) — გამოჩნდება პროდუქტის
        სელექტში. ჰედერის ზოლი ცალკეა: კონტენტი → ნავიგაცია. სლაგი უნდა
        ემთხვეოდეს URL-ს: /category/Nintendo, /category/games, /gifts.
      </p>
      <form onSubmit={handleSubmit} style={{ display: "grid", gap: 10 }}>
        <input
          style={inputStyle}
          placeholder="სახელი (KA), მაგ: ტექნიკა"
          value={form.name}
          onChange={(e) => {
            const name = e.target.value;
            setForm((prev) => ({
              ...prev,
              name,
              slug:
                prev.slug && prev.slug !== prev.name ? prev.slug : name,
              isGift:
                prev.isGift ||
                isGiftCategory({ name, slug: prev.slug || name }),
            }));
          }}
          required
        />
        <input
          style={inputStyle}
          placeholder="სახელი (EN), მაგ: Tech"
          value={form.nameEn}
          onChange={(e) => setForm({ ...form, nameEn: e.target.value })}
        />
        <input
          style={inputStyle}
          placeholder="სლაგი / URL, მაგ: Tech ან Nintendo"
          value={form.slug}
          onChange={(e) => {
            const slug = e.target.value;
            setForm((prev) => ({
              ...prev,
              slug,
              isGift: isGiftCategory({ name: prev.name, slug }),
            }));
          }}
          required
        />
        <input
          style={inputStyle}
          type="number"
          min={0}
          placeholder="რიგი"
          value={form.order}
          onChange={(e) => setForm({ ...form, order: e.target.value })}
        />
        <label className="admin-check">
          <input
            type="checkbox"
            checked={form.showInHeader}
            onChange={(e) =>
              setForm({ ...form, showInHeader: e.target.checked })
            }
          />
          ჰედერში გამოჩენა
        </label>
        <label className="admin-check">
          <input
            type="checkbox"
            checked={form.isGift}
            onChange={(e) => setForm({ ...form, isGift: e.target.checked })}
          />
          საჩუქრების კატეგორია (/gifts)
        </label>
        <AdminSaveBanner status={saveStatus} />
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button type="submit" className="admin-btn primary" disabled={saving}>
            {saving ? "ინახება..." : editingId ? "შენახვა" : "დამატება"}
          </button>
          {editingId ? (
            <button
              type="button"
              className="admin-btn ghost"
              onClick={reset}
            >
              გაუქმება
            </button>
          ) : null}
        </div>
      </form>

      <div className="admin-toolbar" style={{ marginTop: 22 }}>
        <h3 style={{ margin: 0 }}>კატეგორიები ({items.length})</h3>
      </div>
      <div className="admin-product-list">
        {items.map((item) => (
          <div key={item._id} className="admin-product-row admin-content-row">
            <div className="admin-product-info">
              <div>
                <h4>
                  {item.name}
                  {item.nameEn && item.nameEn !== item.name
                    ? ` / ${item.nameEn}`
                    : ""}
                </h4>
                <p>
                  slug: {item.slug} · order {item.order}
                  {item.showInHeader ? " · header" : ""}
                  {isGiftCategory(item) ? " · gifts" : ""}
                </p>
              </div>
            </div>
            <div className="admin-row-actions">
              <button
                type="button"
                className="admin-btn warn"
                onClick={() => {
                  setEditingId(item._id);
                  setForm({
                    name: item.name || "",
                    nameEn: item.nameEn || "",
                    slug: item.slug || "",
                    order: String(item.order ?? 0),
                    showInHeader: item.showInHeader !== false,
                    isGift: isGiftCategory(item),
                  });
                  setSaveStatus(null);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
              >
                რედაქტირება
              </button>
              <button
                type="button"
                className="admin-btn danger"
                onClick={async () => {
                  if (!window.confirm("წავშალოთ ეს კატეგორია?")) return;
                  try {
                    await deleteCategory(item._id);
                    if (editingId === item._id) reset();
                    await load();
                    setSaveStatus({ kind: "ok", text: "წაიშალა" });
                  } catch (err) {
                    setSaveStatus({ kind: "err", text: saveErrorMessage(err) });
                  }
                }}
              >
                წაშლა
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
