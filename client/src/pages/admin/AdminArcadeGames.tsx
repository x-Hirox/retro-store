import { useEffect, useState, type CSSProperties, type FormEvent } from "react";
import AdminImageThumb from "../../components/AdminImageThumb";
import ImageUrlField from "../../components/ImageUrlField";
import {
  createContent,
  deleteContent,
  getArcadeGames,
  updateContent,
} from "../../services/contentService";
import AdminSaveBanner from "../../components/AdminSaveBanner";
import type { IArcadeGame } from "../../types";
import { saveErrorMessage, type AdminSaveStatus } from "../../utils/adminSave";
import { ARCADE_PLATFORMS, slugFromTitle } from "../../data/arcadeGames";

const inputStyle: CSSProperties = {
  padding: "10px",
  borderRadius: "6px",
  border: "1px solid var(--admin-border-strong, var(--border-strong))",
  background: "var(--admin-input-bg, var(--surface))",
  color: "var(--admin-text, var(--text-h))",
  width: "100%",
  boxSizing: "border-box",
};

type FormState = {
  title: string;
  platform: string;
  description: string;
  coverUrl: string;
  playUrl: string;
  enabled: boolean;
};

const emptyForm: FormState = {
  title: "",
  platform: "HTML5",
  description: "",
  coverUrl: "",
  playUrl: "",
  enabled: true,
};

export default function AdminArcadeGames() {
  const [items, setItems] = useState<IArcadeGame[]>([]);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [status, setStatus] = useState<AdminSaveStatus | null>(null);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    try {
      const data = await getArcadeGames({ includeDisabled: true });
      setItems(data);
    } catch (err) {
      console.error(err);
      setStatus({ kind: "err", text: saveErrorMessage(err) });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const reset = () => {
    setForm(emptyForm);
    setEditingId(null);
    setStatus(null);
    setSaving(false);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const title = form.title.trim();
    const platform = form.platform.trim();
    const description = form.description.trim();
    if (!title) {
      setStatus({ kind: "err", text: "ჩაწერე თამაშის სათაური." });
      return;
    }
    if (!platform) {
      setStatus({ kind: "err", text: "აირჩიე პლატფორმა." });
      return;
    }
    setStatus(null);
    setSaving(true);
    const existing = editingId
      ? items.find((item) => item._id === editingId)
      : undefined;
    const payload = {
      slug: existing?.slug || slugFromTitle(title),
      title,
      platform,
      description,
      descriptionEn: existing?.descriptionEn || description,
      coverUrl: form.coverUrl.trim(),
      playUrl: form.playUrl.trim(),
      author: existing?.author || "",
      sourceUrl: existing?.sourceUrl || "",
      license: existing?.license || "",
      hint: existing?.hint || "",
      poster: existing?.poster || "",
      enabled: form.enabled,
      order: existing?.order ?? items.length,
    };
    try {
      const wasEdit = Boolean(editingId);
      if (editingId) {
        await updateContent("arcade-games", editingId, payload);
      } else {
        await createContent("arcade-games", payload);
      }
      reset();
      await load();
      setStatus({
        kind: "ok",
        text: wasEdit ? "თამაში შენახულია" : "თამაში დამატებულია",
      });
    } catch (err: unknown) {
      setStatus({ kind: "err", text: saveErrorMessage(err) });
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (item: IArcadeGame) => {
    setEditingId(item._id);
    setForm({
      title: item.title,
      platform: item.platform,
      description: item.description || "",
      coverUrl: item.coverUrl || "",
      playUrl: item.playUrl || "",
      enabled: item.enabled !== false,
    });
    setStatus(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleToggle = async (item: IArcadeGame) => {
    try {
      await updateContent("arcade-games", item._id, {
        enabled: !item.enabled,
      });
      await load();
      setStatus({
        kind: "ok",
        text: item.enabled ? "გამორთულია /play-ზე" : "ჩართულია /play-ზე",
      });
    } catch (err: unknown) {
      setStatus({ kind: "err", text: saveErrorMessage(err) });
    }
  };

  const handleDelete = async (item: IArcadeGame) => {
    if (!window.confirm(`წავშალოთ ${item.title}?`)) return;
    try {
      await deleteContent("arcade-games", item._id);
      if (editingId === item._id) reset();
      await load();
      setStatus({ kind: "ok", text: "თამაში წაიშალა" });
    } catch (err: unknown) {
      setStatus({ kind: "err", text: saveErrorMessage(err) });
    }
  };

  return (
    <>
      <form onSubmit={handleSubmit} className="admin-form-grid" noValidate>
        <p className="admin-muted" style={{ margin: 0 }}>
          /play არკადის ლეგალური homebrew და HTML5 თამაშები. ROM ატვირთვა და
          კომერციული dump-ები აქ არ არის — მხოლოდ სათაური, პლატფორმა, აღწერა,
          ქავერი, ჩართვა/გამორთვა და HTML5/embed play ლინკი.
        </p>
        <input
          type="text"
          placeholder="სათაური"
          value={form.title}
          onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
          required
          style={inputStyle}
        />
        <select
          value={form.platform}
          onChange={(e) =>
            setForm((prev) => ({ ...prev, platform: e.target.value }))
          }
          required
          style={inputStyle}
        >
          {ARCADE_PLATFORMS.map((platform) => (
            <option key={platform} value={platform}>
              {platform}
            </option>
          ))}
        </select>
        <textarea
          placeholder="აღწერა"
          value={form.description}
          onChange={(e) =>
            setForm((prev) => ({ ...prev, description: e.target.value }))
          }
          required
          rows={3}
          style={inputStyle}
        />
        <ImageUrlField
          value={form.coverUrl}
          onChange={(coverUrl) => setForm((prev) => ({ ...prev, coverUrl }))}
          allowUrl
          required={false}
          hint="ქავერის სურათი — ატვირთე ან ჩასვი URL."
          placeholder="https://… ან /arcade/covers/…"
        />
        <input
          type="text"
          placeholder="Play URL (HTML5 / ლეგალური embed) — არა ROM ფაილი"
          value={form.playUrl}
          onChange={(e) =>
            setForm((prev) => ({ ...prev, playUrl: e.target.value }))
          }
          style={inputStyle}
        />
        <label
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            color: "var(--admin-muted, var(--text))",
            fontSize: 14,
          }}
        >
          <input
            type="checkbox"
            checked={form.enabled}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, enabled: e.target.checked }))
            }
          />
          ჩართულია /play გვერდზე
        </label>
        <AdminSaveBanner status={status} />
        <div className="admin-row-actions">
          <button type="submit" className="admin-btn primary" disabled={saving}>
            {saving
              ? "ინახება..."
              : editingId
                ? "თამაშის შენახვა"
                : "თამაშის დამატება"}
          </button>
          {editingId && (
            <button type="button" className="admin-btn ghost" onClick={reset}>
              გაუქმება
            </button>
          )}
        </div>
      </form>

      <div className="admin-toolbar" style={{ marginTop: 20 }}>
        <h3 style={{ margin: 0 }}>არკადის თამაშები ({items.length})</h3>
      </div>

      {loading ? (
        <p className="admin-muted">იტვირთება...</p>
      ) : (
        <div className="admin-product-list">
          {items
            .slice()
            .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
            .map((item) => (
              <div key={item._id} className="admin-product-row">
                <div className="admin-product-info">
                  <AdminImageThumb src={item.coverUrl} />
                  <div>
                    <h4>
                      {item.title}{" "}
                      <span
                        style={{
                          fontSize: 12,
                          fontWeight: 600,
                          color: item.enabled ? "#059669" : "#6b7280",
                        }}
                      >
                        {item.enabled ? "ON" : "OFF"}
                      </span>
                    </h4>
                    <p>
                      {item.platform}
                      {item.playUrl ? " · play URL" : " · play URL აკლია"}
                    </p>
                  </div>
                </div>
                <div className="admin-row-actions">
                  <button
                    type="button"
                    className="admin-btn ghost"
                    onClick={() => handleToggle(item)}
                  >
                    {item.enabled ? "გამორთვა" : "ჩართვა"}
                  </button>
                  <button
                    type="button"
                    className="admin-btn warn"
                    onClick={() => handleEdit(item)}
                  >
                    რედაქტირება
                  </button>
                  <button
                    type="button"
                    className="admin-btn danger"
                    onClick={() => handleDelete(item)}
                  >
                    წაშლა
                  </button>
                </div>
              </div>
            ))}
        </div>
      )}
    </>
  );
}
