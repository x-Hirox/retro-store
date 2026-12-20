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

const logoThumbStyle: CSSProperties = {
  width: "auto",
  height: "auto",
  maxWidth: 96,
  maxHeight: 48,
  objectFit: "contain",
  borderRadius: 0,
  background: "transparent",
  border: "none",
  boxShadow: "none",
  flexShrink: 0,
  display: "block",
};

export default function AdminImageThumb({
  src,
  logo = false,
}: {
  src?: string | null;
  logo?: boolean;
}) {
  const url = src?.trim();
  const [open, setOpen] = useState(false);
  const canPreview = Boolean(url);
  const style = logo ? logoThumbStyle : thumbStyle;
  const imgClass = logo ? "admin-brand-logo-preview" : undefined;

  return (
    <>
      {canPreview ? (
        <button
          type="button"
          className={`admin-image-thumb-btn${logo ? " is-logo admin-logo-thumb" : ""}`}
          onClick={() => setOpen(true)}
          aria-label="სურათის გადიდება"
          title="გადიდება"
        >
          <img
            src={url}
            alt=""
            width={logo ? undefined : 44}
            height={logo ? undefined : 44}
            className={imgClass}
            style={style}
            onError={(event) => setPlatformImageFallback(event.currentTarget)}
          />
        </button>
      ) : (
        <img
          src={PLATFORM_PLACEHOLDER}
          alt=""
          width={logo ? undefined : 44}
          height={logo ? undefined : 44}
          className={imgClass}
          style={style}
          onError={(event) => setPlatformImageFallback(event.currentTarget)}
        />
      )}
      {open && url && (
        <AdminImagePreview src={url} logo={logo} onClose={() => setOpen(false)} />
      )}
    </>
  );
}
