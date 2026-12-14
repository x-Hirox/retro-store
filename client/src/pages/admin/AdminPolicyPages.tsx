import { useEffect, useMemo, useState } from "react";
import AdminSaveBanner from "../../components/AdminSaveBanner";
import {
  createPolicyPage,
  deletePolicyPage,
  getPolicyPage,
  listPolicyPages,
  savePolicyPage,
  type PolicyPage,
  type PolicyPageSummary,
} from "../../services/policyPageService";
import { saveErrorMessage, type AdminSaveStatus } from "../../utils/adminSave";
import { markdownToSafeHtml } from "../../utils/markdown";

const CORE_SLUGS = new Set(["returns", "terms", "privacy"]);

const emptyForm = {
  slug: "",
  title: "",
  content: "",
};

export default function AdminPolicyPages() {
  const [pages, setPages] = useState<PolicyPageSummary[]>([]);
  const [selectedSlug, setSelectedSlug] = useState("returns");
  const [form, setForm] = useState(emptyForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<AdminSaveStatus | null>(null);
  const [creating, setCreating] = useState(false);

  const loadList = async () => {
    const list = await listPolicyPages();
    setPages(list);
    return list;
  };

  const loadPage = async (slug: string) => {
    const page: PolicyPage = await getPolicyPage(slug);
    setForm({
      slug: page.slug,
      title: page.title,
      content: page.content || "",
    });
    setSelectedSlug(page.slug);
  };

  useEffect(() => {
    (async () => {
      try {
        const list = await loadList();
        const first =
          list.find((p) => p.slug === "returns")?.slug || list[0]?.slug || "returns";
        await loadPage(first);
      } catch (err) {
        setStatus({ kind: "err", text: saveErrorMessage(err) });
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const previewHtml = useMemo(
    () => markdownToSafeHtml(form.content),
    [form.content],
  );

  return (
    <div className="admin-policy">
      <div className="admin-toolbar">
        <span className="admin-muted">იურიდიული / პოლიტიკის გვერდები</span>
        <button
          type="button"
          className="admin-btn ghost"
          onClick={() => {
            setCreating(true);
            setForm({ slug: "", title: "", content: "" });
            setSelectedSlug("");
            setStatus(null);
          }}
        >
          ახალი გვერდი
        </button>
      </div>

      <AdminSaveBanner status={status} />

      {loading ? (
        <p className="admin-muted">იტვირთება...</p>
      ) : (
        <div className="admin-policy-layout">
          <aside className="admin-policy-list">
            {pages.map((page) => (
              <button
                key={page.slug}
                type="button"
                className={
                  selectedSlug === page.slug && !creating
                    ? "admin-policy-item on"
                    : "admin-policy-item"
                }
                onClick={async () => {
                  setCreating(false);
                  setStatus(null);
                  try {
                    await loadPage(page.slug);
                  } catch (err) {
                    setStatus({ kind: "err", text: saveErrorMessage(err) });
                  }
                }}
              >
                <strong>{page.title}</strong>
                <span>/{page.slug}</span>
              </button>
            ))}
          </aside>

          <form
            className="admin-panel-card admin-policy-editor"
            onSubmit={async (e) => {
              e.preventDefault();
              setSaving(true);
              setStatus(null);
              try {
                if (creating) {
                  const created = await createPolicyPage({
                    slug: form.slug,
                    title: form.title,
                    content: form.content,
                  });
                  await loadList();
                  setCreating(false);
                  setSelectedSlug(created.slug);
                  setForm({
                    slug: created.slug,
                    title: created.title,
                    content: created.content || "",
                  });
                  setStatus({ kind: "ok", text: "გვერდი შეიქმნა." });
                } else {
                  await savePolicyPage(selectedSlug, {
                    title: form.title,
                    content: form.content,
                  });
                  await loadList();
                  setStatus({
                    kind: "ok",
                    text: "შენახულია. პუბლიკური გვერდი განახლდება refresh-ის შემდეგ.",
                  });
                }
              } catch (err) {
                setStatus({ kind: "err", text: saveErrorMessage(err) });
              } finally {
                setSaving(false);
              }
            }}
          >
            <h3>{creating ? "ახალი პოლიტიკის გვერდი" : "რედაქტირება"}</h3>
            {creating ? (
              <label className="admin-field">
                <span>Slug (URL)</span>
                <input
                  value={form.slug}
                  onChange={(e) =>
                    setForm({ ...form, slug: e.target.value.toLowerCase() })
                  }
                  placeholder="example-policy"
                  required
                />
              </label>
            ) : (
              <p className="admin-muted" style={{ marginTop: 0 }}>
                გზა:{" "}
                <code>
                  /
                  {selectedSlug === "returns"
                    ? "returns"
                    : selectedSlug === "terms"
                      ? "terms"
                      : selectedSlug === "privacy"
                        ? "privacy"
                        : `legal/${selectedSlug}`}
                </code>
              </p>
            )}

            <label className="admin-field">
              <span>სათაური</span>
              <input
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                required
              />
            </label>

            <label className="admin-field">
              <span>მარკდაუნი</span>
              <textarea
                className="admin-policy-textarea"
                value={form.content}
                onChange={(e) => setForm({ ...form, content: e.target.value })}
                rows={18}
                required
              />
            </label>

            <div className="admin-flow" style={{ marginTop: 8 }}>
              <button type="submit" className="admin-btn" disabled={saving}>
                {saving ? "ინახება..." : "შენახვა"}
              </button>
              {!creating && !CORE_SLUGS.has(selectedSlug) ? (
                <button
                  type="button"
                  className="admin-btn danger"
                  onClick={async () => {
                    if (
                      !window.confirm(
                        `წავშალოთ გვერდი „${form.title}“ (/ ${selectedSlug})?`,
                      )
                    ) {
                      return;
                    }
                    try {
                      await deletePolicyPage(selectedSlug);
                      const list = await loadList();
                      const next = list[0]?.slug || "returns";
                      await loadPage(next);
                      setStatus({ kind: "ok", text: "წაიშალა." });
                    } catch (err) {
                      setStatus({ kind: "err", text: saveErrorMessage(err) });
                    }
                  }}
                >
                  წაშლა
                </button>
              ) : null}
            </div>

            <div className="admin-policy-preview">
              <h4>გადახედვა</h4>
              <div
                className="legal-markdown"
                dangerouslySetInnerHTML={{ __html: previewHtml }}
              />
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
