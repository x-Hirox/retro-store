import { useEffect, useRef } from "react";
import type { AdminSaveStatus } from "../utils/adminSave";

export default function AdminSaveBanner({
  status,
  scroll = true,
}: {
  status: AdminSaveStatus | null;
  scroll?: boolean;
}) {
  const ref = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (!status || !scroll) return;
    ref.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [status, scroll]);

  if (!status) return null;

  return (
    <p
      ref={ref}
      role="status"
      className={`admin-save-banner ${status.kind === "ok" ? "is-ok" : "is-err"}`}
    >
      {status.text}
    </p>
  );
}
