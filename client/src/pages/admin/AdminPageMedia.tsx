import { useEffect, useState } from "react";
import AdminImageThumb from "../../components/AdminImageThumb";
import AdminSaveBanner from "../../components/AdminSaveBanner";
import ImageUrlField from "../../components/ImageUrlField";
import { getPageMedia, updateContent } from "../../services/contentService";
import type { IPageMedia } from "../../types";
import { saveErrorMessage, type AdminSaveStatus } from "../../utils/adminSave";
import { PAGE_MEDIA_FALLBACK, onPageMediaError } from "../../utils/pageMedia";

const SELL_KEYS = ["sell_hero", "sell_collection"] as const;

export default function AdminPageMedia() {
  const [items, setItems] = useState<IPageMedia[]>([]);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [status, setStatus] = useState<AdminSaveStatus | null>(null);

  const load = async () => {
    try {
      const data = await getPageMedia();
      const sellItems = data.filter((item) =>
        SELL_KEYS.includes(item.key as (typeof SELL_KEYS)[number]),
      );
      setItems(sellItems);
      setDrafts(
        Object.fromEntries(sellItems.map((item) => [item._id, item.imageUrl || ""])),
      );
    } catch (err) {
      setItems([]);
      setStatus({ kind: "err", text: saveErrorMessage(err) });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const save = async (item: IPageMedia) => {
    const imageUrl = String(drafts[item._id] || "").trim();
    setSavingId(item._id);
    setStatus(null);
    try {
      await updateContent("page-media", item._id, { imageUrl });
      await load();
      setStatus({
        kind: "ok",
        text: imageUrl
          ? `${item.title} — შეინახა`
          : `${item.title} — ნაგულისხმევი სურათი დაბრუნდა`,
      });
    } catch (err) {
      setStatus({ kind: "err", text: saveErrorMessage(err) });
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="admin-form">
      <div className="admin-form-head">
        <h3>/sell ბანერები</h3>
      </div>
      <p className="admin-muted" style={{ marginTop: 0 }}>
        /sell გვერდის hero ბანერი და კოლექციის სურათი. ატვირთე Cloudinary-ზე ან
        ჩასვი ლინკი. ცარიელი ველი აბრუნებს ნაგულისხმევ სურათს.
      </p>
      <AdminSaveBanner status={status} />
      {loading ? (
        <p className="admin-muted">იტვირთება...</p>
      ) : items.length === 0 ? (
        <p className="admin-muted">სურათების სლოტები ვერ მოიძებნა.</p>
      ) : (
        <div className="admin-product-list">
          {items.map((item) => {
            const draft = drafts[item._id] ?? "";
            const preview = draft.trim() || PAGE_MEDIA_FALLBACK[item.key] || "";
            return (
              <div
                key={item._id}
                className="admin-product-row"
                style={{ alignItems: "flex-start", flexWrap: "wrap" }}
              >
                <div className="admin-product-info">
                  {preview ? (
                    <img
                      src={preview}
                      alt=""
                      onError={(event) =>
                        onPageMediaError(event.currentTarget, item.key)
                      }
                    />
                  ) : (
                    <AdminImageThumb src="" />
                  )}
                  <div>
                    <h4>{item.title}</h4>
                    <p>
                      {item.key}
                      {item.key === "sell_hero" ? " · /sell hero" : " · /sell"}
                    </p>
                  </div>
                </div>
                <div style={{ flex: "1 1 280px", minWidth: 0 }}>
                  <ImageUrlField
                    required={false}
                    allowUrl
                    value={draft}
                    onChange={(imageUrl) =>
                      setDrafts((prev) => ({ ...prev, [item._id]: imageUrl }))
                    }
                    hint="ფართო JPG/WebP. ფაილი ადის Cloudinary-ზე, ან ჩასვი ლინკი."
                    placeholder="https://res.cloudinary.com/..."
                  />
                  <div className="admin-row-actions" style={{ marginTop: 10 }}>
                    <button
                      type="button"
                      className="admin-btn primary"
                      disabled={savingId === item._id}
                      onClick={() => save(item)}
                    >
                      {savingId === item._id ? "ინახება..." : "შენახვა"}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
