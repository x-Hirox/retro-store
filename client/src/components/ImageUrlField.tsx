import { useRef, useState } from "react";
import API from "../services/api";
import type { IProductColor } from "../types";
import type { PrimaryColor } from "../utils/productColors";
import AdminImagePreview from "./AdminImagePreview";
import AdminImageThumb from "./AdminImageThumb";

export default function ImageUrlField({
  value,
  onChange,
  required = true,
  hint: fallbackHint,
  placeholder,
  allowUrl = false,
  logoPreview = false,
}: {
  value: string;
  onChange: (url: string) => void;
  placeholder?: string;
  required?: boolean;
  hint?: string;
  allowUrl?: boolean;
  logoPreview?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [hint, setHint] = useState("");

  const onFile = async (file?: File) => {
    if (!file) return;
    setBusy(true);
    setHint("");
    try {
      const body = new FormData();
      body.append("image", file);
      const { data } = await API.post("/uploads", body);
      onChange(data.url);
      setHint("სურათი Cloudinary-ზე აიტვირთა");
    } catch (err: any) {
      setHint(err.response?.data?.message || "ატვირთვა ვერ მოხდა. სცადე თავიდან.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="image-url-field">
      <div className="image-url-field-row">
        <AdminImageThumb src={value} logo={logoPreview} />
        <div className="image-url-controls">
          {allowUrl && (
            <input
              type="text"
              placeholder={placeholder || "სურათის ლინკი ან /images/platforms/dsl.png"}
              value={value}
              onChange={(e) => onChange(e.target.value)}
              required={required && !value}
            />
          )}
          <label className="image-file-btn">
            {busy
              ? "იტვირთება..."
              : value
                ? "სურათის შეცვლა"
                : "ფოტოს ატვირთვა კომპიუტერიდან"}
            <input
              type="file"
              accept="image/*,.png,.jpg,.jpeg,.webp,.svg,.gif,.heic,.heif"
              hidden
              disabled={busy}
              onChange={(e) => {
                onFile(e.target.files?.[0]);
                e.currentTarget.value = "";
              }}
            />
          </label>
          {value && (
            <button type="button" className="image-url-clear" onClick={() => onChange("")}>
              წაშლა
            </button>
          )}
          {required && !value && (
            <p className="image-url-hint is-warn">საჭიროა ფოტო — ატვირთე ან ჩასვი ლინკი.</p>
          )}
          <details
            className="image-url-more"
            open={allowUrl || (required && !value) || hint.includes("ვერ")}
          >
            <summary>ან Cloudinary ლინკის ჩასმა</summary>
            <input
              type="text"
              placeholder={placeholder || "https://res.cloudinary.com/..."}
              value={value}
              onChange={(e) => onChange(e.target.value)}
            />
          </details>
          <p className={`image-url-hint${hint.includes("ვერ") ? " is-warn" : ""}`}>
            {hint ||
              fallbackHint ||
              "ფაილი ადის Cloudinary-ზე. თუ ატვირთვა ვერ მოხდა, ჩასვი ლინკი."}
          </p>
        </div>
      </div>
    </div>
  );
}

export function GalleryImagesField({
  images,
  onChange,
}: {
  images: string[];
  onChange: (images: string[]) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState("");
  const [hint, setHint] = useState("");
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [dragOver, setDragOver] = useState<number | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const suppressClick = useRef(false);

  const moveImage = (from: number, to: number) => {
    if (
      from === to ||
      from < 0 ||
      to < 0 ||
      from >= images.length ||
      to >= images.length
    ) {
      return;
    }
    const next = [...images];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    onChange(next);
  };

  const onFiles = async (fileList: FileList | null) => {
    if (!fileList?.length) return;
    const slotsLeft = 8 - images.length;
    if (slotsLeft <= 0) {
      setHint("მაქსიმუმ 8 დამატებითი სურათი");
      return;
    }

    const selected = Array.from(fileList);
    const files = selected.slice(0, slotsLeft);
    const skipped = selected.length - files.length;

    setBusy(true);
    setHint("");
    setProgress("");

    const uploaded: string[] = [];
    let failCount = 0;

    for (let i = 0; i < files.length; i++) {
      setProgress(`იტვირთება... ${i + 1}/${files.length}`);
      try {
        const body = new FormData();
        body.append("image", files[i]);
        const { data } = await API.post("/uploads", body);
        uploaded.push(data.url);
      } catch {
        failCount += 1;
      }
    }

    if (uploaded.length) {
      onChange([...images, ...uploaded]);
    }

    const parts: string[] = [];
    if (uploaded.length === 1) {
      parts.push("სურათი Cloudinary-ზე აიტვირთა");
    } else if (uploaded.length > 1) {
      parts.push(`${uploaded.length} სურათი Cloudinary-ზე აიტვირთა`);
    }
    if (failCount > 0) {
      parts.push(
        failCount === 1
          ? "1 სურათის ატვირთვა ვერ მოხდა"
          : `${failCount} სურათის ატვირთვა ვერ მოხდა`,
      );
    }
    if (skipped > 0) {
      parts.push(`მაქსიმუმ 8 — ${skipped} გამოტოვდა`);
    }
    if (!parts.length) {
      parts.push("ატვირთვა ვერ მოხდა. სცადე თავიდან.");
    }

    setHint(parts.join(". ") + ".");
    setProgress("");
    setBusy(false);
  };

  return (
    <div className="image-url-field">
      <p className="image-url-hint">
        დამატებითი სურათები (გვერდი, უკანა მხარე, კომპლექტი). ფაილი ადის
        Cloudinary-ზე — პროდუქტის გვერდზე ქვემოთ thumbs-ად გამოჩნდება. Ctrl/Shift
        დააწკაპუნე რამდენიმე ფაილის ერთად ასარჩევად. გადაათრიე thumbs რიგის
        შესაცვლელად.
      </p>
      {images.length > 0 && (
        <div className="gallery-admin">
          {images.map((url, index) => (
            <div
              key={`${url}-${index}`}
              className={`gallery-admin-item${
                dragFrom === index ? " is-dragging" : ""
              }${dragOver === index ? " is-drag-over" : ""}`}
              draggable={!busy}
              onDragStart={(e) => {
                suppressClick.current = true;
                setDragFrom(index);
                e.dataTransfer.effectAllowed = "move";
                e.dataTransfer.setData("text/plain", String(index));
              }}
              onDragEnd={() => {
                setDragFrom(null);
                setDragOver(null);
                window.setTimeout(() => {
                  suppressClick.current = false;
                }, 0);
              }}
              onDragOver={(e) => {
                e.preventDefault();
                e.dataTransfer.dropEffect = "move";
                if (dragOver !== index) setDragOver(index);
              }}
              onDragLeave={() => {
                if (dragOver === index) setDragOver(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                const raw = e.dataTransfer.getData("text/plain");
                const from = Number(raw);
                moveImage(Number.isFinite(from) ? from : (dragFrom ?? -1), index);
                setDragFrom(null);
                setDragOver(null);
              }}
            >
              <button
                type="button"
                className="gallery-admin-thumb"
                title="გადიდება"
                aria-label={`სურათის გადიდება ${index + 1}`}
                onClick={() => {
                  if (suppressClick.current) return;
                  setPreviewUrl(url);
                }}
              >
                <img src={url} alt="" draggable={false} />
              </button>
              <button
                type="button"
                onClick={() =>
                  onChange(images.filter((_, item) => item !== index))
                }
              >
                წაშლა
              </button>
            </div>
          ))}
        </div>
      )}
      <label className="image-file-btn">
        {busy ? progress || "იტვირთება..." : "კიდევ სურათის დამატება"}
        <input
          type="file"
          accept="image/*,.png,.jpg,.jpeg,.webp,.svg,.gif,.heic,.heif"
          multiple
          hidden
          disabled={busy || images.length >= 8}
          onChange={(e) => {
            void onFiles(e.target.files);
            e.currentTarget.value = "";
          }}
        />
      </label>
      {hint && (
        <p
          className={`image-url-hint${hint.includes("ვერ") ? " is-warn" : ""}`}
        >
          {hint}
        </p>
      )}
      {previewUrl && (
        <AdminImagePreview
          src={previewUrl}
          onClose={() => setPreviewUrl(null)}
        />
      )}
    </div>
  );
}

const COLOR_PRESETS: PrimaryColor[] = [
  { name: "შავი", hex: "#111111" },
  { name: "ლურჯი", hex: "#2563eb" },
  { name: "მწვანე", hex: "#16a34a" },
  { name: "ოქროსფერი", hex: "#d4a017" },
  { name: "წითელი", hex: "#dc2626" },
  { name: "იასამნისფერი", hex: "#7c3aed" },
  { name: "თეთრი", hex: "#f4f4f5" },
];

const MAX_COLOR_VARIANTS = 8;
const HEX_RE = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

function normalizeHex(value: string, fallback = "#ec4899") {
  const hex = String(value || "").trim();
  return HEX_RE.test(hex) ? hex : fallback;
}

function sameColorName(a: string, b: string) {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

/** Unified color variants — every selectable color lives here (not on the cover). */
export function ProductColorsField({
  colors,
  onChange,
}: {
  colors: IProductColor[];
  onChange: (colors: IProductColor[]) => void;
}) {
  const [customOpen, setCustomOpen] = useState(false);
  const [customName, setCustomName] = useState("");
  const [customHex, setCustomHex] = useState("#ec4899");
  const [customHint, setCustomHint] = useState("");

  const add = (preset: PrimaryColor) => {
    if (colors.length >= MAX_COLOR_VARIANTS) return;
    if (colors.some((item) => sameColorName(item.name, preset.name))) return;
    onChange([
      ...colors,
      { name: preset.name, hex: preset.hex, imageUrl: "", stock: 0 },
    ]);
  };

  const openCustom = () => {
    if (colors.length >= MAX_COLOR_VARIANTS) {
      setCustomHint("მაქსიმუმ 8 ფერის ვარიანტი");
      setCustomOpen(true);
      return;
    }
    setCustomHint("");
    setCustomOpen(true);
  };

  const addCustom = () => {
    const name = customName.trim();
    const hex = normalizeHex(customHex);
    if (!name) {
      setCustomHint("ჩაწერე ფერის სახელი, მაგ. ვარდისფერი ან ღია ლურჯი.");
      return;
    }
    if (colors.length >= MAX_COLOR_VARIANTS) {
      setCustomHint("მაქსიმუმ 8 ფერის ვარიანტი");
      return;
    }
    if (colors.some((item) => sameColorName(item.name, name))) {
      setCustomHint("ეს ფერი უკვე დამატებულია.");
      return;
    }
    onChange([...colors, { name, hex, imageUrl: "", stock: 0 }]);
    setCustomName("");
    setCustomHex("#ec4899");
    setCustomHint("");
    setCustomOpen(false);
  };

  const patch = (index: number, next: Partial<IProductColor>) => {
    onChange(
      colors.map((item, i) => (i === index ? { ...item, ...next } : item)),
    );
  };

  const named = colors.filter((item) => item.name.trim());
  const grand = named.reduce(
    (sum, item) => sum + Math.max(0, Number(item.stock) || 0),
    0,
  );

  return (
    <div className="color-admin">
      <h4 className="color-admin-title">ფერების ვარიანტები</h4>
      <p className="image-url-hint">
        ყველა არჩევადი ფერი აქაა (მაგ. შავი, იასამნისფერი). ზედა ატვირთვა =
        ზოგადი cover. თითო ვარიანტს აქვს swatch, მარაგი, სურვილისამებრ ფასი და
        საკუთარი ფოტო. სულ მარაგი = ვარიანტების ჯამი.
      </p>
      {named.length > 0 && (
        <p className="color-admin-total">
          სულ მარაგი {grand} ცალი
          {named
            .map((item) => ` · ${item.name} ${Number(item.stock) || 0}`)
            .join("")}
        </p>
      )}
      <div className="color-admin-presets">
        {COLOR_PRESETS.map((preset) => {
          const blocked = colors.some((item) => item.name === preset.name);
          return (
            <button
              key={preset.name}
              type="button"
              className="color-admin-preset"
              disabled={blocked || colors.length >= MAX_COLOR_VARIANTS}
              onClick={() => add(preset)}
            >
              <i style={{ background: preset.hex }} />
              {preset.name}
            </button>
          );
        })}
        <button
          type="button"
          className={`color-admin-preset${customOpen ? " is-on" : ""}`}
          onClick={openCustom}
          disabled={colors.length >= MAX_COLOR_VARIANTS && !customOpen}
        >
          + სხვა ფერი
        </button>
      </div>
      {customOpen && (
        <div className="color-admin-custom">
          <p className="image-url-hint">
            საკუთარი ფერი — სახელი და swatch (მაგ. ვარდისფერი, ღია ლურჯი).
          </p>
          <div className="color-admin-custom-row">
            <input
              type="color"
              value={normalizeHex(customHex)}
              onChange={(e) => setCustomHex(e.target.value)}
              aria-label="საკუთარი ფერის swatch"
            />
            <input
              type="text"
              placeholder="ფერის სახელი (ვარდისფერი / ღია ლურჯი)"
              value={customName}
              onChange={(e) => {
                setCustomName(e.target.value);
                if (customHint) setCustomHint("");
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addCustom();
                }
              }}
              autoFocus
            />
            <input
              type="text"
              className="color-admin-hex"
              placeholder="#ec4899"
              value={customHex}
              onChange={(e) => setCustomHex(e.target.value)}
              aria-label="HEX"
              spellCheck={false}
            />
            <button type="button" className="color-admin-preset" onClick={addCustom}>
              დამატება
            </button>
            <button
              type="button"
              className="image-url-clear"
              onClick={() => {
                setCustomOpen(false);
                setCustomHint("");
              }}
            >
              გაუქმება
            </button>
          </div>
          {customHint && <p className="image-url-hint is-warn">{customHint}</p>}
        </div>
      )}
      {colors.map((item, index) => (
        <div key={`${item.name}-${index}`} className="color-admin-row">
          <input
            type="color"
            value={HEX_RE.test(item.hex) ? item.hex : "#111111"}
            onChange={(e) => patch(index, { hex: e.target.value })}
            aria-label="ფერი"
          />
          <input
            type="text"
            placeholder="ფერის სახელი (მწვანე)"
            value={item.name}
            onChange={(e) => patch(index, { name: e.target.value })}
          />
          <div className="color-admin-nums">
            <label className="color-admin-qty">
              ცალი
              <input
                type="number"
                min={0}
                max={999}
                placeholder="0"
                value={item.stock ?? 0}
                onChange={(e) =>
                  patch(index, { stock: Math.max(0, Number(e.target.value) || 0) })
                }
              />
            </label>
            <label className="color-admin-qty">
              ფასი ₾
              <input
                type="number"
                min={0}
                step="1"
                placeholder="როგორც პროდუქტზე"
                value={item.price ?? ""}
                onChange={(e) =>
                  patch(index, {
                    price: e.target.value === "" ? null : Number(e.target.value),
                  })
                }
              />
            </label>
            <label className="color-admin-qty">
              ფასდაკლება %
              <input
                type="number"
                min={0}
                max={90}
                placeholder="როგორც პროდუქტზე"
                value={item.discount ?? ""}
                onChange={(e) =>
                  patch(index, {
                    discount:
                      e.target.value === "" ? null : Number(e.target.value),
                  })
                }
              />
            </label>
          </div>
          <p className="image-url-hint">
            ცარიელი ფასი/ფასდაკლება = პროდუქტის ზედა ველები. 0% ნიშნავს ამ ფერზე
            ფასდაკლება არაა.
          </p>
          <ImageUrlField
            value={item.imageUrl || ""}
            onChange={(url) => patch(index, { imageUrl: url })}
            required={false}
            hint="ამ ფერის მთავარი ფოტო (PDP-ზე swatch-ზე ირთვება). ცარიელი = ზოგადი cover. გალერეა ზემოთ ცალკეა."
          />
          <button
            type="button"
            className="image-url-clear"
            onClick={() => onChange(colors.filter((_, i) => i !== index))}
          >
            ფერის წაშლა
          </button>
        </div>
      ))}
    </div>
  );
}
