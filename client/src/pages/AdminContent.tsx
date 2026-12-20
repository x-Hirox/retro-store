import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import {
  createContent,
  deleteContent,
  getBrands,
  getChatMessages,
  getChatReplies,
  getCollections,
  getFaqs,
  getReviews,
  getSiteSettings,
  updateContent,
  updateSettings,
} from "../services/contentService";
import AdminImageThumb from "../components/AdminImageThumb";
import ImageUrlField from "../components/ImageUrlField";
import type {
  IBrand,
  IChatMessage,
  IChatQuickReply,
  ICollectionPage,
  IFaq,
  IReview,
  ISiteSettings,
} from "../types";
import AdminSaveBanner from "../components/AdminSaveBanner";
import { saveErrorMessage, type AdminSaveStatus } from "../utils/adminSave";
import { DEFAULT_RETURNS_POLICY } from "../utils/returnsPolicy";
import { normalizeHttpUrl } from "../utils/socials";
import AdminPlatformCards from "./admin/AdminPlatformCards";
import AdminArcadeGames from "./admin/AdminArcadeGames";
import AdminCategories from "./admin/AdminCategories";
import AdminNav from "./admin/AdminNav";
import AdminPageMedia from "./admin/AdminPageMedia";

type Tab =
  | "platforms"
  | "categories"
  | "nav"
  | "brands"
  | "arcade"
  | "socials"
  | "reviews"
  | "faqs"
  | "chat"
  | "collections"
  | "page-media"
  | "settings";

const inputStyle: CSSProperties = {
  padding: "10px",
  borderRadius: "6px",
  border: "1px solid var(--admin-border-strong, var(--border-strong))",
  background: "var(--admin-input-bg, var(--surface))",
  color: "var(--admin-text, var(--text-h))",
  width: "100%",
  boxSizing: "border-box",
};

export default function AdminContent() {
  const [tab, setTab] = useState<Tab>("nav");

  return (
    <div>
      <p style={{ margin: "0 0 14px", fontSize: 13, color: "var(--admin-muted, var(--text))" }}>
        ნავიგაცია = ჰედერის ზოლი (რიგი, GEO/ENG, ლინკები). კატეგორიები =
        პროდუქტის სელექტი. კონსოლების ბარათები = კატეგორიის სურათები.
        ბრენდები = მთავარი გვერდის ლოგოები. სოციალური = ფუტერის ლინკები.
        /sell ბანერები = გაყიდე გვერდის hero და კოლექციის სურათები.
        პროდუქტები, ფასდაკლება და ბანერები ზედა ტაბებშია.
      </p>
      <div className="admin-subtabs">
        {(
          [
            ["nav", "ნავიგაცია"],
            ["categories", "კატეგორიები"],
            ["platforms", "კონსოლების ბარათები"],
            ["brands", "ბრენდები"],
            ["arcade", "არკადა /play"],
            ["socials", "სოციალური ქსელები"],
            ["reviews", "შეფასებები"],
            ["faqs", "კითხვები"],
            ["chat", "ჩატი"],
            ["collections", "კოლექციები"],
            ["page-media", "/sell ბანერები"],
            ["settings", "საიტის ტექსტები"],
          ] as [Tab, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={tab === id ? "on" : undefined}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "nav" && <AdminNav />}
      {tab === "categories" && <AdminCategories />}
      {tab === "platforms" && <AdminPlatformCards />}
      {tab === "brands" && <BrandsAdmin />}
      {tab === "arcade" && <AdminArcadeGames />}
      {tab === "socials" && <SocialsAdmin />}
      {tab === "reviews" && <ReviewsAdmin />}
      {tab === "faqs" && <FaqsAdmin />}
      {tab === "chat" && (
        <div style={{ display: "grid", gap: 28 }}>
          <ChatAdmin />
          <InboxAdmin />
        </div>
      )}
      {tab === "collections" && <CollectionsAdmin />}
      {tab === "page-media" && <AdminPageMedia />}
      {tab === "settings" && <SettingsAdmin />}
    </div>
  );
}

function ReviewsAdmin() {
  const [items, setItems] = useState<IReview[]>([]);
  const [form, setForm] = useState({
    name: "",
    text: "",
    stars: "5",
    avatarUrl: "",
    productImageUrl: "",
  });

  const load = () => getReviews().then(setItems);
  useEffect(() => {
    load();
  }, []);

  return (
    <CrudBlock
      title="მომხმარებლის შეფასებები"
      onSubmit={async () => {
        await createContent("reviews", {
          ...form,
          stars: Number(form.stars) || 5,
          verified: true,
        });
        setForm({ name: "", text: "", stars: "5", avatarUrl: "", productImageUrl: "" });
        load();
      }}
    >
      <input style={inputStyle} placeholder="სახელი" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
      <textarea style={inputStyle} placeholder="ტექსტი" value={form.text} onChange={(e) => setForm({ ...form, text: e.target.value })} required />
      <input style={inputStyle} placeholder="ვარსკვლავები 1-5" value={form.stars} onChange={(e) => setForm({ ...form, stars: e.target.value })} />
      <input style={inputStyle} placeholder="ავატარის URL (Cloudinary ან სხვა)" value={form.avatarUrl} onChange={(e) => setForm({ ...form, avatarUrl: e.target.value })} />
      <ImageUrlField
        required={false}
        value={form.productImageUrl}
        onChange={(imageUrl) => setForm({ ...form, productImageUrl: imageUrl })}
        hint="რევიუს პროდუქტის ფოტო — ატვირთე ფაილი."
      />
      <List
        items={items.map((item) => ({
          id: item._id,
          title: `${item.name} — ${item.stars}★`,
          subtitle: item.text,
          imageUrl: item.productImageUrl || item.avatarUrl,
        }))}
        onDelete={async (id) => {
          await deleteContent("reviews", id);
          load();
        }}
      />
    </CrudBlock>
  );
}

function FaqsAdmin() {
  const emptyForm = { question: "", answer: "" };
  const [items, setItems] = useState<IFaq[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const load = () => getFaqs().then(setItems);
  useEffect(() => {
    load();
  }, []);

  return (
    <CrudBlock
      title="ხშირად დასმული კითხვები"
      submitLabel={editingId ? "შენახვა" : "დამატება"}
      onSubmit={async () => {
        const existing = editingId ? items.find((item) => item._id === editingId) : undefined;
        const payload = {
          question: form.question.trim(),
          answer: form.answer.trim(),
          order: existing?.order ?? items.length,
          collectionSlug: existing?.collectionSlug ?? "",
        };
        if (editingId) {
          await updateContent("faqs", editingId, payload);
          setEditingId(null);
        } else {
          await createContent("faqs", payload);
        }
        setForm(emptyForm);
        load();
      }}
    >
      <input style={inputStyle} placeholder="კითხვა" value={form.question} onChange={(e) => setForm({ ...form, question: e.target.value })} required />
      <textarea style={inputStyle} placeholder="პასუხი" value={form.answer} onChange={(e) => setForm({ ...form, answer: e.target.value })} required />
      {editingId && (
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <button type="submit" style={smallBtn("#10b981")}>
            ცვლილების შენახვა
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingId(null);
              setForm(emptyForm);
            }}
            style={smallBtn("#475569")}
          >
            გაუქმება
          </button>
        </div>
      )}
      <List
        items={items.map((item) => ({
          id: item._id,
          title: item.question,
          subtitle: item.answer,
          extra: (
            <button
              type="button"
              onClick={() => {
                setEditingId(item._id);
                setForm({
                  question: item.question,
                  answer: item.answer,
                });
              }}
              style={smallBtn("#f59e0b")}
            >
              რედაქტირება
            </button>
          ),
        }))}
        onDelete={async (id) => {
          await deleteContent("faqs", id);
          if (editingId === id) {
            setEditingId(null);
            setForm(emptyForm);
          }
          load();
        }}
      />
    </CrudBlock>
  );
}

function ChatAdmin() {
  const [items, setItems] = useState<IChatQuickReply[]>([]);
  const [form, setForm] = useState({ title: "", description: "", icon: "💬", reply: "" });
  const load = () => getChatReplies().then(setItems);
  useEffect(() => {
    load();
  }, []);

  return (
    <CrudBlock
      title="ჩატის სწრაფი პასუხები (ეს ჩანს ჩატის ფანჯარაში)"
      onSubmit={async () => {
        await createContent("chat-replies", form);
        setForm({ title: "", description: "", icon: "💬", reply: "" });
        load();
      }}
    >
      <input style={inputStyle} placeholder="სათაური" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
      <input style={inputStyle} placeholder="მოკლე აღწერა" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
      <input style={inputStyle} placeholder="იკონი (emoji)" value={form.icon} onChange={(e) => setForm({ ...form, icon: e.target.value })} />
      <textarea style={inputStyle} placeholder="ავტომატური პასუხი" value={form.reply} onChange={(e) => setForm({ ...form, reply: e.target.value })} required />
      <List
        items={items.map((item) => ({ id: item._id, title: item.title, subtitle: item.reply }))}
        onDelete={async (id) => {
          await deleteContent("chat-replies", id);
          load();
        }}
      />
    </CrudBlock>
  );
}

function InboxAdmin() {
  const [items, setItems] = useState<IChatMessage[]>([]);
  useEffect(() => {
    getChatMessages().then(setItems).catch(() => setItems([]));
  }, []);
  return (
    <div>
      <h3>ჩატის შემოსული შეტყობინებები</h3>
      {items.length === 0 && <p>ჯერ შეტყობინება არ არის.</p>}
      {items.map((item) => (
        <div key={item._id} className="admin-inbox-item">
          <strong>{item.visitorName || "სტუმარი"}</strong>
          <p>{item.message}</p>
          {item.reply && <p style={{ color: "#059669" }}>პასუხი: {item.reply}</p>}
        </div>
      ))}
    </div>
  );
}

function BrandsAdmin() {
  const emptyForm = { name: "", slug: "", imageUrl: "" };
  const [items, setItems] = useState<IBrand[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const load = () => getBrands().then(setItems).catch(() => setItems([]));

  useEffect(() => {
    load();
  }, []);

  return (
    <CrudBlock
      title="ბრენდები (ლოგოები)"
      submitLabel={editingId ? "შენახვა" : "დამატება"}
      onSubmit={async () => {
        const payload = {
          name: form.name.trim(),
          slug: form.slug.trim() || form.name.trim(),
          imageUrl: form.imageUrl.trim(),
          order: editingId
            ? items.find((item) => item._id === editingId)?.order ?? 0
            : items.length,
        };
        if (editingId) {
          await updateContent("brands", editingId, payload);
          setEditingId(null);
        } else {
          await createContent("brands", payload);
        }
        setForm(emptyForm);
        load();
      }}
    >
      <p style={{ margin: 0, fontSize: 13, color: "var(--admin-muted, var(--text))" }}>
        მთავარი გვერდის „მოძებნე ბრენდის მიხედვით“ ზოლი. PNG, JPG, WebP, SVG ან
        GIF — ატვირთე Cloudinary-ზე ან ჩასვი ლინკი. ბმული: /category/Nintendo.
      </p>
      <input
        style={inputStyle}
        placeholder="დასახელება, მაგ: Nintendo"
        value={form.name}
        onChange={(e) => {
          const name = e.target.value;
          setForm((prev) => ({
            ...prev,
            name,
            slug: prev.slug && prev.slug !== prev.name ? prev.slug : name,
          }));
        }}
        required
      />
      <input
        style={inputStyle}
        placeholder="ბმული / სლაგი, მაგ: Nintendo ან /category/Nintendo"
        value={form.slug}
        onChange={(e) => setForm({ ...form, slug: e.target.value })}
        required
      />
      <ImageUrlField
        value={form.imageUrl}
        onChange={(imageUrl) => setForm({ ...form, imageUrl })}
        allowUrl
        logoPreview
        placeholder="https://res.cloudinary.com/... ან /nintendo.svg"
        hint="ლოგო Cloudinary-ზე ადის, ან ჩასვი ლინკი."
      />
      {editingId && (
        <button
          type="button"
          onClick={() => {
            setEditingId(null);
            setForm(emptyForm);
          }}
          style={smallBtn("#475569")}
        >
          გაუქმება
        </button>
      )}
      <List
        items={items.map((item) => ({
          id: item._id,
          title: item.name,
          subtitle: `/category/${item.slug}`,
          imageUrl: item.imageUrl,
          extra: (
              <button
                type="button"
                onClick={() => {
                  setEditingId(item._id);
                  setForm({
                    name: item.name,
                    slug: item.slug,
                    imageUrl: item.imageUrl,
                  });
                }}
                style={smallBtn("#f59e0b")}
              >
                რედაქტირება
              </button>
          ),
        }))}
        onDelete={async (id) => {
          await deleteContent("brands", id);
          load();
        }}
        logoThumbs
      />
    </CrudBlock>
  );
}

function CollectionsAdmin() {
  const [items, setItems] = useState<ICollectionPage[]>([]);
  const [form, setForm] = useState({
    brand: "",
    title: "",
    subtitle: "",
    description: "",
    bannerColor: "#c41e3a",
  });
  const load = () => getCollections().then(setItems);
  useEffect(() => {
    load();
  }, []);

  return (
    <CrudBlock
      title="კოლექციის გვერდის ტექსტები"
      onSubmit={async () => {
        await createContent("collections", form);
        setForm({ brand: "", title: "", subtitle: "", description: "", bannerColor: "#c41e3a" });
        load();
      }}
    >
      <input style={inputStyle} placeholder="brand: nintendo" value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} required />
      <input style={inputStyle} placeholder="სათაური" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
      <input style={inputStyle} placeholder="ქვესათაური" value={form.subtitle} onChange={(e) => setForm({ ...form, subtitle: e.target.value })} />
      <input style={inputStyle} placeholder="ბანერის ფერი, მაგ: #c41e3a" value={form.bannerColor} onChange={(e) => setForm({ ...form, bannerColor: e.target.value })} />
      <textarea style={inputStyle} placeholder="აღწერა" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
      <List
        items={items.map((item) => ({
          id: item._id,
          title: item.title,
          subtitle: item.description,
          extra: (
            <button
              type="button"
              onClick={async () => {
                const description = prompt("ახალი აღწერა", item.description) || item.description;
                await updateContent("collections", item._id, { ...item, description });
                load();
              }}
              style={smallBtn("#f59e0b")}
            >
              აღწერის შეცვლა
            </button>
          ),
        }))}
        onDelete={async (id) => {
          await deleteContent("collections", id);
          load();
        }}
      />
    </CrudBlock>
  );
}

function SocialsAdmin() {
  const [form, setForm] = useState<ISiteSettings>({
    chatGreeting: "",
    chatSubtitle: "",
    newsletterTitle: "",
    newsletterButton: "",
    footerPhone: "",
    footerEmail: "",
    footerHours: "",
    footerAddress: "",
    socialInstagram: "",
    socialFacebook: "",
    socialTiktok: "",
    socialYoutube: "",
    socialX: "",
    extraSocials: [],
  });
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  useEffect(() => {
    getSiteSettings()
      .then((settings) =>
        setForm({
          ...settings,
          extraSocials: Array.isArray(settings.extraSocials) ? settings.extraSocials : [],
        }),
      )
      .catch((err: unknown) => setStatus({ kind: "err", text: saveErrorMessage(err) }));
  }, []);

  const saveSocials = async () => {
    setSaving(true);
    setStatus(null);
    const extras = (form.extraSocials || [])
      .map((row) => ({
        label: String(row.label || "").trim(),
        url: normalizeHttpUrl(row.url),
      }))
      .filter((row) => row.label && row.url);
    try {
      const saved = await updateSettings({
        socialFacebook: normalizeHttpUrl(form.socialFacebook),
        socialInstagram: normalizeHttpUrl(form.socialInstagram),
        socialTiktok: normalizeHttpUrl(form.socialTiktok),
        socialYoutube: normalizeHttpUrl(form.socialYoutube),
        socialX: normalizeHttpUrl(form.socialX),
        extraSocials: extras,
      });
      setForm((prev) => ({
        ...prev,
        socialFacebook: saved.socialFacebook || "",
        socialInstagram: saved.socialInstagram || "",
        socialTiktok: saved.socialTiktok || "",
        socialYoutube: saved.socialYoutube || "",
        socialX: saved.socialX || "",
        extraSocials: Array.isArray(saved.extraSocials) ? saved.extraSocials : extras,
      }));
      setStatus({
        kind: "ok",
        text: "შენახულია. ფუტერი განახლდება საიტის გვერდის განახლების შემდეგ.",
      });
    } catch (err: unknown) {
      setStatus({ kind: "err", text: saveErrorMessage(err) });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void saveSocials();
      }}
      className="admin-panel-card"
    >
      <h3>სოციალური ქსელები</h3>
      <p style={{ margin: 0, fontSize: 13, color: "var(--admin-muted, var(--text))" }}>
        ცარიელი ველი ფუტერში არ გამოჩნდება. თუ https:// გამოტოვე, შენახვისას დაემატება.
      </p>
      <AdminSaveBanner status={status} scroll={false} />
      {(
        [
          ["socialFacebook", "Facebook", "https://www.facebook.com/..."],
          ["socialInstagram", "Instagram", "https://www.instagram.com/..."],
          ["socialTiktok", "TikTok", "https://www.tiktok.com/@..."],
          ["socialYoutube", "YouTube", "https://www.youtube.com/@..."],
          ["socialX", "X / Twitter", "https://x.com/..."],
        ] as const
      ).map(([key, label, placeholder]) => (
        <label key={key} style={{ display: "grid", gap: 4, fontSize: 13, color: "var(--admin-muted, var(--text))" }}>
          {label}
          <input
            style={inputStyle}
            placeholder={placeholder}
            value={String(form[key] || "")}
            onChange={(e) => setForm({ ...form, [key]: e.target.value })}
            onBlur={(e) =>
              setForm((prev) => ({
                ...prev,
                [key]: normalizeHttpUrl(e.target.value) || e.target.value.trim(),
              }))
            }
          />
        </label>
      ))}
      <p style={{ margin: "8px 0 0", fontSize: 13, color: "var(--admin-muted, var(--text))" }}>სხვა არხები</p>
      {(form.extraSocials || []).map((row, index) => (
        <div key={index} style={{ display: "grid", gridTemplateColumns: "1fr 2fr auto", gap: 8 }}>
          <input
            style={inputStyle}
            placeholder="სახელი (მაგ. Discord)"
            value={row.label || ""}
            onChange={(e) => {
              const extraSocials = [...(form.extraSocials || [])];
              extraSocials[index] = { ...(extraSocials[index] || {}), label: e.target.value };
              setForm({ ...form, extraSocials });
            }}
          />
          <input
            style={inputStyle}
            placeholder="https://..."
            value={row.url || ""}
            onChange={(e) => {
              const extraSocials = [...(form.extraSocials || [])];
              extraSocials[index] = { ...(extraSocials[index] || {}), url: e.target.value };
              setForm({ ...form, extraSocials });
            }}
          />
          <button
            type="button"
            style={smallBtn("#ef4444")}
            onClick={() =>
              setForm({
                ...form,
                extraSocials: (form.extraSocials || []).filter((_, i) => i !== index),
              })
            }
          >
            წაშლა
          </button>
        </div>
      ))}
      <button
        type="button"
        style={{ ...smallBtn("#6b7280"), padding: "10px", justifySelf: "start" }}
        onClick={() =>
          setForm({
            ...form,
            extraSocials: [...(form.extraSocials || []), { label: "", url: "" }],
          })
        }
      >
        სხვა არხის დამატება
      </button>
      <AdminSaveBanner status={status} />
      <button
        type="submit"
        disabled={saving}
        style={{
          ...smallBtn(saving ? "#64748b" : "#10b981"),
          padding: "12px",
          opacity: saving ? 0.8 : 1,
        }}
      >
        {saving ? "ინახება..." : "შენახვა"}
      </button>
    </form>
  );
}

function SettingsAdmin() {
  const [form, setForm] = useState<ISiteSettings>({
    chatGreeting: "",
    chatSubtitle: "",
    footerPhone: "",
    footerEmail: "",
    footerHours: "",
    footerAddress: "",
    returnsPolicy: "",
  });
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  useEffect(() => {
    getSiteSettings()
      .then((settings) =>
        setForm({
          ...settings,
          returnsPolicy: String(settings.returnsPolicy || "").trim() || DEFAULT_RETURNS_POLICY,
        }),
      )
      .catch((err: unknown) => setStatus({ kind: "err", text: saveErrorMessage(err) }));
  }, []);

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setSaving(true);
        setStatus(null);
        try {
          await updateSettings({
            chatGreeting: form.chatGreeting,
            chatSubtitle: form.chatSubtitle,
            footerPhone: form.footerPhone,
            footerEmail: form.footerEmail,
            footerHours: form.footerHours,
            footerAddress: form.footerAddress,
            returnsPolicy: form.returnsPolicy,
          });
          setStatus({
            kind: "ok",
            text: "შენახულია. /returns განახლდება გვერდის განახლების შემდეგ.",
          });
        } catch (err: unknown) {
          setStatus({ kind: "err", text: saveErrorMessage(err) });
        } finally {
          setSaving(false);
        }
      }}
      className="admin-panel-card"
    >
      <h3>საიტის ტექსტები (ჩატი, ფუტერი)</h3>
      <AdminSaveBanner status={status} scroll={false} />
      {(
        [
          ["chatGreeting", "ჩატის მისალმება"],
          ["chatSubtitle", "ჩატის ქვეტექსტი"],
          ["footerPhone", "ტელეფონი"],
          ["footerEmail", "ელფოსტა"],
          ["footerHours", "სამუშაო საათები"],
          ["footerAddress", "მისამართი"],
        ] as [keyof ISiteSettings, string][]
      ).map(([key, label]) => (
        <input
          key={key}
          style={inputStyle}
          placeholder={label}
          value={String(form[key] || "")}
          onChange={(e) => setForm({ ...form, [key]: e.target.value })}
        />
      ))}
      <h3>დაბრუნების წესები (legacy fallback)</h3>
      <p style={{ margin: 0, fontSize: 13, color: "var(--admin-muted, var(--text))" }}>
        ძირითადი რედაქტორი: ადმინის ტაბი „პოლიტიკა / გვერდები“. /returns ჯერ PolicyPage-ს კითხულობს;
        აქედან შენახული ტექსტი მხოლოდ fallback-ია. ფუტერში იურიდიული ბმულებია.
      </p>
      <textarea
        style={{ ...inputStyle, minHeight: 220, resize: "vertical" }}
        placeholder="დაბრუნების წესები"
        value={form.returnsPolicy || ""}
        onChange={(e) => setForm({ ...form, returnsPolicy: e.target.value })}
      />
      <button
        type="button"
        style={{ ...smallBtn("#6b7280"), padding: "10px" }}
        onClick={() => setForm({ ...form, returnsPolicy: DEFAULT_RETURNS_POLICY })}
      >
        ნაგულისხმევი ტექსტის ჩასმა
      </button>
      <AdminSaveBanner status={status} />
      <button
        type="submit"
        disabled={saving}
        style={{
          ...smallBtn(saving ? "#64748b" : "#10b981"),
          padding: "12px",
          opacity: saving ? 0.8 : 1,
        }}
      >
        {saving ? "ინახება..." : "შენახვა"}
      </button>
    </form>
  );
}

function CrudBlock({
  title,
  onSubmit,
  children,
  submitLabel = "დამატება",
}: {
  title: string;
  onSubmit: () => Promise<void>;
  children: ReactNode;
  submitLabel?: string;
}) {
  const [status, setStatus] = useState<AdminSaveStatus | null>(null);
  const [saving, setSaving] = useState(false);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setSaving(true);
        setStatus(null);
        try {
          await onSubmit();
          setStatus({ kind: "ok", text: "შენახულია" });
        } catch (err: unknown) {
          setStatus({ kind: "err", text: saveErrorMessage(err) });
        } finally {
          setSaving(false);
        }
      }}
      style={{ display: "grid", gap: 10 }}
    >
      <h3>{title}</h3>
      {children}
      <AdminSaveBanner status={status} />
      <button
        type="submit"
        disabled={saving}
        style={{
          ...smallBtn(saving ? "#64748b" : "#10b981"),
          padding: 12,
          opacity: saving ? 0.8 : 1,
        }}
      >
        {saving ? "ინახება..." : submitLabel}
      </button>
    </form>
  );
}

function List({
  items,
  onDelete,
  logoThumbs = false,
}: {
  items: {
    id: string;
    title: string;
    subtitle?: string;
    imageUrl?: string;
    extra?: ReactNode;
  }[];
  onDelete: (id: string) => Promise<void>;
  logoThumbs?: boolean;
}) {
  return (
    <div className="admin-product-list" style={{ marginTop: 16 }}>
      {items.map((item) => (
        <div key={item.id} className="admin-product-row admin-content-row">
          <div className="admin-product-info">
            <AdminImageThumb src={item.imageUrl} logo={logoThumbs} />
            <div>
              <h4>{item.title}</h4>
              {item.subtitle ? <p>{item.subtitle}</p> : null}
            </div>
          </div>
          <div className="admin-row-actions">
            {item.extra}
            <button type="button" onClick={() => onDelete(item.id)} style={smallBtn("#ef4444")}>
              წაშლა
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}

function smallBtn(bg: string): CSSProperties {
  return {
    background: bg,
    color: "#fff",
    border: "none",
    padding: "6px 12px",
    borderRadius: 6,
    cursor: "pointer",
    fontWeight: 600,
  };
}
