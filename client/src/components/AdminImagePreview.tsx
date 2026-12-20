import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";

export default function AdminImagePreview({
  src,
  onClose,
  label = "გადიდებული სურათი",
  logo = false,
}: {
  src: string;
  onClose: () => void;
  label?: string;
  logo?: boolean;
}) {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCloseRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  return createPortal(
    <div
      className="admin-image-preview"
      role="dialog"
      aria-modal="true"
      aria-label={label}
    >
      <button
        type="button"
        className="admin-image-preview-dim"
        aria-label="დახურვა"
        onClick={onClose}
      />
      <button
        type="button"
        className="admin-image-preview-close"
        onClick={onClose}
        aria-label="დახურვა"
      >
        ×
      </button>
      <img
        src={src}
        alt=""
        className={`admin-image-preview-img${logo ? " is-logo" : ""}`}
      />
    </div>,
    document.body,
  );
}
