import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { ICategory, IHeaderNavItem } from "../../types";
import { getCategories } from "../../services/categoryService";
import {
  createNavItem,
  deleteNavItem,
  getNavItems,
  reorderNavItems,
  updateNavItem,
} from "../../services/navService";
import AdminSaveBanner from "../../components/AdminSaveBanner";
import { saveErrorMessage, type AdminSaveStatus } from "../../utils/adminSave";
import { categoryHref } from "../../utils/categoryMatch";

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
  key: "",
  labelKa: "",
  labelEn: "",
  href: "",
  order: "0",
  visible: true,
  flyoutBrand: "",
  linkClass: "",
  childrenText: "",
};

function childrenToText(children?: { name: string; slug: string }[]) {
  if (!children?.length) return "";
  return children.map((c) => `${c.name}|${c.slug}`).join("\n");
}

function parseChildren(text: string): { name: string; slug: string }[] {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [name, slug] = line.split("|").map((s) => s.trim());
      if (!name) return null;
      return { name, slug: slug || name };
    })
    .filter(Boolean) as { name: string; slug: string }[];
}

function slugifyKey(raw: string) {
  return String(raw || "")
    .trim()
    .replace(/^\/category\//i, "")
    .replace(/^\/+/, "")
    .slice(0, 80);
}

export default function AdminNav() {
  const [items, setItems] = useState<IHeaderNavItem[]>([]);
  const [categories, setCategories] = useState<ICategory[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saveStatus, setSaveStatus] = useState<AdminSaveStatus | null>(null);
  const [saving, setSaving] = useState(false);
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [dragOver, setDragOver] = useState<number | null>(null);
  const reorderBusy = useRef(false);

  const load = () =>
    Promise.all([
      getNavItems().catch(() => [] as IHeaderNavItem[]),
      getCategories().catch(() => [] as ICategory[]),
    ]).then(([nav, cats]) => {
      setItems(
        [...nav].sort(
          (a, b) =>
            (a.order ?? 0) - (b.order ?? 0) ||
            String(a.labelKa).localeCompare(String(b.labelKa)),
        ),
      );
      setCategories(
        [...cats].sort(
          (a, b) =>
            (a.order ?? 0) - (b.order ?? 0) ||
            String(a.name).localeCompare(String(b.name)),
        ),
      );
    });

  useEffect(() => {
    load();
  }, []);

  const reset = () => {
    setEditingId(null);
    setForm(emptyForm);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.labelKa.trim() || !form.href.trim()) {
      setSaveStatus({ kind: "err", text: "labelKa და href სავალდებულოა" });
      return;
    }
    const key = slugifyKey(form.key || form.labelEn || form.labelKa);
    if (!key) {
      setSaveStatus({ kind: "err", text: "key სავალდებულოა" });
      return;
    }
    setSaving(true);
    setSaveStatus(null);
    try {
      const payload = {
        key,
        labelKa: form.labelKa.trim(),
        labelEn: form.labelEn.trim() || form.labelKa.trim(),
        href: form.href.trim().startsWith("/")
          ? form.href.trim()
          : `/${form.href.trim()}`,
        order: Math.max(0, Math.floor(Number(form.order) || 0)),
        visible: form.visible,
        flyoutBrand: form.flyoutBrand.trim(),
        linkClass: form.linkClass.trim(),
        children: parseChildren(form.childrenText),
      };
      if (editingId) {
        await updateNavItem(editingId, payload);
      } else {
        await createNavItem({
          ...payload,
          order:
            form.order && Number(form.order) > 0
              ? payload.order
              : items.length,
        });
      }
      reset();
      await load();
      setSaveStatus({
        kind: "ok",
        text: editingId ? "ნავიგაცია შენახულია" : "ნავიგაცია დამატებულია",
      });
    } catch (err) {
      setSaveStatus({ kind: "err", text: saveErrorMessage(err) });
    } finally {
      setSaving(false);
    }
  };

  const persistOrder = async (next: IHeaderNavItem[]) => {
    if (reorderBusy.current) return;
    reorderBusy.current = true;
    setSaveStatus(null);
    try {
      const ranked = next.map((item, index) => ({
        ...item,
        order: index,
      }));
      setItems(ranked);
      const saved = await reorderNavItems(
        ranked.map((item) => ({ id: item._id, order: item.order })),
      );
      setItems(
        [...saved].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
      );
      setSaveStatus({ kind: "ok", text: "რიგი შენახულია" });
    } catch (err) {
      setSaveStatus({ kind: "err", text: saveErrorMessage(err) });
      await load();
    } finally {
      reorderBusy.current = false;
    }
  };

  const moveItem = (from: number, to: number) => {
    if (from < 0 || to < 0 || from === to || from >= items.length || to >= items.length) {
      return;
    }
    const next = items.slice();
    const [row] = next.splice(from, 1);
    next.splice(to, 0, row);
    void persistOrder(next);
  };

  return (
    <div className="admin-form" style={{ borderColor: "var(--admin-border, var(--border))" }}>
      <div className="admin-form-head">
        <h3 style={{ color: "#38bdf8" }}>
          {editingId ? "ნავიგაციის რედაქტირება" : "ახალი ნავიგაციის პუნქტი"}
        </h3>
      </div>
      <p className="admin-muted" style={{ margin: "0 0 12px" }}>
        ჰედერის ზოლი (ყველა, ბრენდები, დისკები, გაყიდე კონსოლი…). გადაათრიე
        სიაში რიგის შესაცვლელად. შრიფტი/გაპები ავტომატურად ერგება ბევრ
        პუნქტს — კოდის ცვლილება აღარ სჭირდება.
      </p>
      <form onSubmit={handleSubmit} style={{ display: "grid", gap: 10 }}>
        <input
          style={inputStyle}
          placeholder="labelKa, მაგ: ტექნიკა"
          value={form.labelKa}
          onChange={(e) => {
            const labelKa = e.target.value;
            setForm((prev) => ({
              ...prev,
              labelKa,
              key:
                prev.key && prev.key !== prev.labelKa && prev.key !== prev.labelEn
                  ? prev.key
                  : slugifyKey(labelKa),
            }));
          }}
          required
        />
        <input
          style={inputStyle}
          placeholder="labelEn, მაგ: Tech"
          value={form.labelEn}
          onChange={(e) => setForm({ ...form, labelEn: e.target.value })}
        />
        <input
          style={inputStyle}
          placeholder="key (უნიკალური), მაგ: Tech ან Nintendo"
          value={form.key}
          onChange={(e) => setForm({ ...form, key: e.target.value })}
          required
        />
        <input
          style={inputStyle}
          placeholder="href, მაგ: /category/Tech ან /sell"
          value={form.href}
          onChange={(e) => setForm({ ...form, href: e.target.value })}
          required
        />
        <label className="admin-muted" style={{ fontSize: 12 }}>
          კატეგორიის მარშრუტი (სწრაფი შევსება)
          <select
            style={{ ...inputStyle, marginTop: 4 }}
            value=""
            onChange={(e) => {
              const slug = e.target.value;
              if (!slug) return;
              const cat = categories.find((c) => c.slug === slug);
              if (!cat) return;
              const brandKeys = new Set([
                "nintendo",
                "playstation",
                "xbox",
                "sega",
                "chinese consoles",
              ]);
              const fly =
                brandKeys.has(String(cat.slug).toLowerCase()) ||
                brandKeys.has(String(cat.nameEn || "").toLowerCase())
                  ? cat.slug
                  : "";
              setForm((prev) => ({
                ...prev,
                labelKa: cat.name || prev.labelKa,
                labelEn: cat.nameEn || cat.name || prev.labelEn,
                key: prev.key || cat.slug,
                href: categoryHref(cat),
                flyoutBrand: fly || prev.flyoutBrand,
                linkClass:
                  String(cat.slug).toLowerCase() === "gifts" || cat.isGift
                    ? "gifts-nav-link"
                    : prev.linkClass,
              }));
            }}
          >
            <option value="">— აირჩიე კატეგორია —</option>
            {categories.map((cat) => (
              <option key={cat._id} value={cat.slug}>
                {cat.name} ({categoryHref(cat)})
              </option>
            ))}
          </select>
        </label>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button
            type="button"
            className="admin-btn ghost"
            onClick={() =>
              setForm((prev) => ({
                ...prev,
                key: prev.key || "All",
                labelKa: prev.labelKa || "ყველა",
                labelEn: prev.labelEn || "All",
                href: "/",
                flyoutBrand: "",
                linkClass: "",
              }))
            }
          >
            შევსება: ყველა /
          </button>
          <button
            type="button"
            className="admin-btn ghost"
            onClick={() =>
              setForm((prev) => ({
                ...prev,
                key: prev.key || "sell",
                labelKa: prev.labelKa || "გაყიდე კონსოლი",
                labelEn: prev.labelEn || "Sell console",
                href: "/sell",
                flyoutBrand: "",
                linkClass: "sell-nav-link",
              }))
            }
          >
            შევსება: გაყიდე /sell
          </button>
        </div>
        <input
          style={inputStyle}
          type="number"
          min={0}
          placeholder="რიგი"
          value={form.order}
          onChange={(e) => setForm({ ...form, order: e.target.value })}
        />
        <input
          style={inputStyle}
          placeholder="flyoutBrand (Nintendo/PlayStation/… ცარიელი = უბრალო ლინკი)"
          value={form.flyoutBrand}
          onChange={(e) => setForm({ ...form, flyoutBrand: e.target.value })}
        />
        <input
          style={inputStyle}
          placeholder="linkClass (გასაყიდი: sell-nav-link, საჩუქრები: gifts-nav-link)"
          value={form.linkClass}
          onChange={(e) => setForm({ ...form, linkClass: e.target.value })}
        />
        <textarea
          style={{ ...inputStyle, minHeight: 72, fontFamily: "inherit" }}
          placeholder={
            "ოფციონალური flyout ბავშვები (თითო ხაზი: Name|slug)\nცარიელი + flyoutBrand = პლატფორმის ბარათები"
          }
          value={form.childrenText}
          onChange={(e) => setForm({ ...form, childrenText: e.target.value })}
        />
        <label className="admin-check">
          <input
            type="checkbox"
            checked={form.visible}
            onChange={(e) =>
              setForm({ ...form, visible: e.target.checked })
            }
          />
          ხილული ჰედერში
        </label>
        <AdminSaveBanner status={saveStatus} />
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button type="submit" className="admin-btn primary" disabled={saving}>
            {saving ? "ინახება..." : editingId ? "შენახვა" : "დამატება"}
          </button>
          {editingId ? (
            <button type="button" className="admin-btn ghost" onClick={reset}>
              გაუქმება
            </button>
          ) : null}
        </div>
      </form>

      <div className="admin-toolbar" style={{ marginTop: 22 }}>
        <h3 style={{ margin: 0 }}>ნავიგაცია ({items.length})</h3>
      </div>
      {items.length === 0 ? (
        <p className="admin-muted" style={{ margin: "8px 0 14px" }}>
          სია ცარიელია. თუ ლოკალურად ტესტავ, API უნდა იყოს{" "}
          <code>http://127.0.0.1:10000</code> და Vite{" "}
          <code>VITE_API_URL=http://127.0.0.1:10000/api</code>{" "}
          (<code>client/.env.local</code>), შემდეგ API რესტარტი — seed ჩაწერს
          სტანდარტულ 10 პუნქტს.
        </p>
      ) : null}
      <div className="admin-product-list">
        {items.map((item, index) => (
          <div
            key={item._id}
            className={`admin-product-row admin-content-row${
              dragFrom === index ? " is-dragging" : ""
            }${dragOver === index ? " is-drag-over" : ""}`}
            draggable
            onDragStart={() => setDragFrom(index)}
            onDragOver={(e) => {
              e.preventDefault();
              if (dragOver !== index) setDragOver(index);
            }}
            onDragLeave={() => {
              if (dragOver === index) setDragOver(null);
            }}
            onDrop={(e) => {
              e.preventDefault();
              const from = dragFrom;
              setDragFrom(null);
              setDragOver(null);
              if (from == null) return;
              moveItem(from, index);
            }}
            onDragEnd={() => {
              setDragFrom(null);
              setDragOver(null);
            }}
            style={{ cursor: "grab" }}
          >
            <div className="admin-product-info">
              <div>
                <h4>
                  <span style={{ opacity: 0.45, marginRight: 8 }}>⋮⋮</span>
                  {item.labelKa}
                  {item.labelEn && item.labelEn !== item.labelKa
                    ? ` / ${item.labelEn}`
                    : ""}
                  {!item.visible ? " (დამალული)" : ""}
                </h4>
                <p>
                  key: {item.key} · {item.href} · order {item.order}
                  {item.flyoutBrand ? ` · flyout ${item.flyoutBrand}` : ""}
                  {item.linkClass ? ` · ${item.linkClass}` : ""}
                  {item.children?.length
                    ? ` · ${item.children.length} children`
                    : ""}
                </p>
              </div>
            </div>
            <div className="admin-row-actions">
              <button
                type="button"
                className="admin-btn ghost"
                disabled={index === 0}
                onClick={() => moveItem(index, index - 1)}
                title="ზემოთ"
              >
                ↑
              </button>
              <button
                type="button"
                className="admin-btn ghost"
                disabled={index >= items.length - 1}
                onClick={() => moveItem(index, index + 1)}
                title="ქვემოთ"
              >
                ↓
              </button>
              <button
                type="button"
                className="admin-btn warn"
                onClick={() => {
                  setEditingId(item._id);
                  setForm({
                    key: item.key || "",
                    labelKa: item.labelKa || "",
                    labelEn: item.labelEn || "",
                    href: item.href || "",
                    order: String(item.order ?? 0),
                    visible: item.visible !== false,
                    flyoutBrand: item.flyoutBrand || "",
                    linkClass: item.linkClass || "",
                    childrenText: childrenToText(item.children),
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
                  if (!window.confirm("წავშალოთ ეს ნავიგაციის პუნქტი?")) return;
                  try {
                    await deleteNavItem(item._id);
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
