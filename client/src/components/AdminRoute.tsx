import { useEffect, useState, type ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { authService } from "../services/authService";

export default function AdminRoute({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<"loading" | "admin" | "deny">(() =>
    localStorage.getItem("token") ? "loading" : "deny",
  );

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) {
      setStatus("deny");
      return;
    }

    let cancelled = false;
    authService
      .me()
      .then((data) => {
        if (cancelled) return;
        if (data.user) {
          localStorage.setItem("user", JSON.stringify(data.user));
        }
        setStatus(data.user?.role === "admin" ? "admin" : "deny");
      })
      .catch(() => {
        if (!cancelled) setStatus("deny");
      });

    return () => {
      cancelled = true;
    };
  }, []);

  if (status === "loading") {
    return (
      <div className="admin-route-loading" role="status" aria-live="polite">
        <p>ადმინი იტვირთება...</p>
      </div>
    );
  }
  if (status !== "admin") return <Navigate to="/login" replace />;
  return <>{children}</>;
}
