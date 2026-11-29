import { useEffect, useState } from "react";
import SeoHead from "../components/SeoHead";
import { getSiteSettings } from "../services/contentService";
import { DEFAULT_RETURNS_POLICY } from "../utils/returnsPolicy";

export default function Returns() {
  const [text, setText] = useState(DEFAULT_RETURNS_POLICY);

  useEffect(() => {
    getSiteSettings()
      .then((settings) => {
        const next = String(settings.returnsPolicy || "").trim();
        if (next) setText(next);
      })
      .catch(() => undefined);
  }, []);

  return (
    <main className="legal-page" style={{ maxWidth: 760, margin: "40px auto", padding: "0 20px 64px" }}>
      <SeoHead
        title="დაბრუნების წესები"
        description="RetroBit-ის დისტანციური ყიდვის დაბრუნების წესები."
        path="/returns"
      />
      <h1 style={{ color: "var(--text-h)", marginBottom: 16 }}>დაბრუნების წესები</h1>
      <p style={{ color: "var(--muted, var(--text))", fontSize: "0.92rem", marginBottom: 24 }}>
        ეს ტექსტი ზოგადი წესია და არ არის იურიდიული კონსულტაცია.
      </p>
      <div
        style={{
          whiteSpace: "pre-wrap",
          lineHeight: 1.65,
          background: "var(--code-bg)",
          border: "1px solid var(--border)",
          borderRadius: 16,
          padding: 24,
        }}
      >
        {text}
      </div>
    </main>
  );
}
