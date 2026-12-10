import { useState, type CSSProperties } from "react";
import {
  PLATFORM_PLACEHOLDER,
  setPlatformImageFallback,
} from "../utils/platformPlaceholder";
import AdminImagePreview from "./AdminImagePreview";

const thumbStyle: CSSProperties = {
  width: 44,
  height: 44,
  objectFit: "contain",
  borderRadius: 6,
  background: "#f1f5f9",
  border: "1px solid #334155",
  flexShrink: 0,
  display: "block",
};

export default function AdminImageThumb({ src }: { src?: string | null }) {
  const url = src?.trim();
  const [open, setOpen] = useState(false);
  const canPreview = Boolean(url);

  return (
    <>
      {canPreview ? (
        <button
          type="button"
          className="admin-image-thumb-btn"
          onClick={() => setOpen(true)}
          aria-label="სურათის გადიდება"
          title="გადიდება"
        >
          <img
            src={url}
            alt=""
            width={44}
            height={44}
            style={thumbStyle}
            onError={(event) => setPlatformImageFallback(event.currentTarget)}
          />
        </button>
      ) : (
        <img
          src={PLATFORM_PLACEHOLDER}
          alt=""
          width={44}
          height={44}
          style={thumbStyle}
          onError={(event) => setPlatformImageFallback(event.currentTarget)}
        />
      )}
      {open && url && (
        <AdminImagePreview src={url} onClose={() => setOpen(false)} />
      )}
    </>
  );
}
