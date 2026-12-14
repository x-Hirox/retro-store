import { useEffect, useMemo, useState } from "react";
import SeoHead from "../components/SeoHead";
import { getPolicyPage } from "../services/policyPageService";
import { getSiteSettings } from "../services/contentService";
import { markdownToSafeHtml } from "../utils/markdown";
import { DEFAULT_RETURNS_POLICY } from "../utils/returnsPolicy";

type Props = {
  slug: string;
  path: string;
  fallbackTitle: string;
  fallbackDescription: string;
  /** Extra fallback when PolicyPage + settings are empty. */
  fallbackContent?: string;
};

export default function LegalPage({
  slug,
  path,
  fallbackTitle,
  fallbackDescription,
  fallbackContent = "",
}: Props) {
  const [title, setTitle] = useState(fallbackTitle);
  const [content, setContent] = useState(fallbackContent);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const page = await getPolicyPage(slug);
        if (cancelled) return;
        if (page?.title) setTitle(page.title);
        if (String(page?.content || "").trim()) {
          setContent(page.content);
          setLoaded(true);
          return;
        }
      } catch {
        /* fall through */
      }

      if (slug === "returns") {
        try {
          const settings = await getSiteSettings();
          const next = String(settings.returnsPolicy || "").trim();
          if (!cancelled && next) {
            setContent(next);
            setLoaded(true);
            return;
          }
        } catch {
          /* ignore */
        }
        if (!cancelled) {
          setContent(fallbackContent || DEFAULT_RETURNS_POLICY);
        }
      } else if (!cancelled && fallbackContent) {
        setContent(fallbackContent);
      }
      if (!cancelled) setLoaded(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [slug, fallbackContent]);

  const html = useMemo(() => markdownToSafeHtml(content), [content]);
  const looksLikeMarkdown = /(^|\n)\s*#{1,3}\s|\*\*|^\s*[-*]\s/m.test(content);

  return (
    <main className="legal-page">
      <SeoHead
        title={title}
        description={fallbackDescription}
        path={path}
      />
      <h1>{title}</h1>
      <p className="legal-page-note">
        ეს ტექსტი ზოგადი წესია და არ არის იურიდიული კონსულტაცია.
      </p>
      {!loaded ? (
        <p className="admin-muted">იტვირთება...</p>
      ) : looksLikeMarkdown || html.includes("<h") ? (
        <div
          className="legal-markdown"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      ) : (
        <div className="legal-plain">{content}</div>
      )}
    </main>
  );
}
