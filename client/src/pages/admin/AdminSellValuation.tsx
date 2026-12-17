import { useEffect, useMemo, useState, type CSSProperties } from "react";
import AdminSaveBanner from "../../components/AdminSaveBanner";
import {
  PSP_VITA_GROUP,
  SELL_CONSOLE_GROUPS,
  SELL_VALUATION_FALLBACK,
  groupedSellConsoles,
  suggestGroupKey,
  type SellValuationConfig,
  type SellValuationConsole,
  type SellValuationFactor,
} from "../../data/sellValuation";
import {
  getSellValuation,
  updateSellValuation,
} from "../../services/contentService";
import { saveErrorMessage, type AdminSaveStatus } from "../../utils/adminSave";

const inputStyle: CSSProperties = {
  padding: "8px 10px",
  borderRadius: "6px",
  border: "1px solid var(--admin-border-strong, var(--border-strong))",
  background: "var(--admin-input-bg, var(--surface))",
  color: "var(--admin-text, var(--text-h))",
  width: "100%",
  boxSizing: "border-box",
};

const emptyConsole = (): SellValuationConsole => ({
  id: `console-${Date.now()}`,
  label: "",
  min: 50,
  max: 100,
  groupKey: "",
});

const emptyFactor = (prefix: string): SellValuationFactor => ({
  id: `${prefix}-${Date.now()}`,
  label: "",
  multiplier: 1,
});

export default function AdminSellValuation() {
  const [config, setConfig] = useState<SellValuationConfig>(SELL_VALUATION_FALLBACK);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<AdminSaveStatus | null>(null);
  const [newConsole, setNewConsole] = useState(emptyConsole());

  useEffect(() => {
    getSellValuation()
      .then(setConfig)
      .catch(() => setConfig(SELL_VALUATION_FALLBACK))
      .finally(() => setLoading(false));
  }, []);

  const grouped = useMemo(
    () => groupedSellConsoles(config.consoles),
    [config.consoles],
  );

  const creditPct = Math.round((Number(config.creditBonus) - 1) * 100);

  const updateConsole = (id: string, patch: Partial<SellValuationConsole>) => {
    setConfig((prev) => ({
      ...prev,
      consoles: prev.consoles.map((row) =>
        row.id === id ? { ...row, ...patch } : row,
      ),
    }));
  };

  const updateFactor = (
    key: "conditions" | "kits",
    id: string,
    patch: Partial<SellValuationFactor>,
  ) => {
    setConfig((prev) => ({
      ...prev,
      [key]: prev[key].map((row) => (row.id === id ? { ...row, ...patch } : row)),
    }));
  };

  const save = async () => {
    setSaving(true);
    setStatus(null);
    try {
      const saved = await updateSellValuation(config);
      setConfig(saved);
      setStatus({ kind: "ok", text: "Trade-in ფასები შენახულია — /sell კალკულატორი განახლდა" });
    } catch (err) {
      setStatus({ kind: "err", text: saveErrorMessage(err) });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <p className="admin-muted">იტვირთება...</p>;
  }

  return (
    <div>
      <div className="admin-form">
        <div className="admin-form-head">
          <h3 style={{ color: "#38bdf8", margin: 0 }}>Trade-in / გაყიდვის ფასები</h3>
          <button
            type="button"
            className="admin-btn primary"
            disabled={saving}
            onClick={save}
          >
            {saving ? "ინახება..." : "შენახვა"}
          </button>
        </div>
        <p className="admin-muted" style={{ margin: "0 0 14px" }}>
          ეს ცხრილი პირდაპირ კვებავს /sell სწრაფ შეფასებას. მინ/მაქს = ნაღდი
          ბაზა (კარგი მეორადი, მხოლოდ კონსოლი). მდგომარეობა და კომპლექტი
          მრავლდება ამ რიცხვებზე. PSP და PS Vita ერთ ვარიანტად ჩანს კალკულატორში.
        </p>
        <AdminSaveBanner status={status} />

        <label className="admin-check" style={{ margin: "12px 0 18px", gap: 10 }}>
          მაღაზიის კრედიტის დანამატი
          <input
            style={{ ...inputStyle, width: 80 }}
            type="number"
            min={0}
            max={100}
            value={creditPct}
            onChange={(e) =>
              setConfig((prev) => ({
                ...prev,
                creditBonus: 1 + Math.max(0, Number(e.target.value) || 0) / 100,
              }))
            }
          />
          %
        </label>

        <h4 style={{ margin: "8px 0 8px" }}>კონსოლები</h4>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>სახელი</th>
                <th>მინ ₾</th>
                <th>მაქს ₾</th>
                <th>ჯგუფი</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {config.consoles.map((row) => (
                <tr
                  key={row.id}
                  className={
                    row.groupKey === PSP_VITA_GROUP ? "is-grouped" : undefined
                  }
                >
                  <td>
                    <input
                      style={inputStyle}
                      value={row.label}
                      onChange={(e) => {
                        const label = e.target.value;
                        updateConsole(row.id, {
                          label,
                          groupKey: row.groupKey || suggestGroupKey(label),
                        });
                      }}
                    />
                  </td>
                  <td>
                    <input
                      style={inputStyle}
                      type="number"
                      min={0}
                      value={row.min}
                      onChange={(e) =>
                        updateConsole(row.id, {
                          min: Number(e.target.value) || 0,
                        })
                      }
                    />
                  </td>
                  <td>
                    <input
                      style={inputStyle}
                      type="number"
                      min={0}
                      value={row.max}
                      onChange={(e) =>
                        updateConsole(row.id, {
                          max: Number(e.target.value) || 0,
                        })
                      }
                    />
                  </td>
                  <td>
                    <select
                      style={inputStyle}
                      value={row.groupKey || ""}
                      onChange={(e) =>
                        updateConsole(row.id, { groupKey: e.target.value })
                      }
                    >
                      <option value="">ცალკე</option>
                      {SELL_CONSOLE_GROUPS.map((group) => (
                        <option key={group.key} value={group.key}>
                          {group.label}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="admin-btn danger"
                      disabled={config.consoles.length <= 1}
                      onClick={() =>
                        setConfig((prev) => ({
                          ...prev,
                          consoles: prev.consoles.filter((item) => item.id !== row.id),
                        }))
                      }
                    >
                      წაშლა
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="admin-sell-add">
          <input
            style={inputStyle}
            placeholder="ახალი კონსოლი, მაგ: Dreamcast"
            value={newConsole.label}
            onChange={(e) => {
              const label = e.target.value;
              setNewConsole((prev) => ({
                ...prev,
                label,
                groupKey: prev.groupKey || suggestGroupKey(label),
              }));
            }}
          />
          <input
            style={inputStyle}
            type="number"
            min={0}
            placeholder="მინ"
            value={newConsole.min}
            onChange={(e) =>
              setNewConsole((prev) => ({
                ...prev,
                min: Number(e.target.value) || 0,
              }))
            }
          />
          <input
            style={inputStyle}
            type="number"
            min={0}
            placeholder="მაქს"
            value={newConsole.max}
            onChange={(e) =>
              setNewConsole((prev) => ({
                ...prev,
                max: Number(e.target.value) || 0,
              }))
            }
          />
          <select
            style={inputStyle}
            value={newConsole.groupKey || ""}
            onChange={(e) =>
              setNewConsole((prev) => ({ ...prev, groupKey: e.target.value }))
            }
          >
            <option value="">ცალკე</option>
            {SELL_CONSOLE_GROUPS.map((group) => (
              <option key={group.key} value={group.key}>
                {group.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="admin-btn"
            onClick={() => {
              if (!newConsole.label.trim()) return;
              setConfig((prev) => ({
                ...prev,
                consoles: [
                  ...prev.consoles,
                  {
                    ...newConsole,
                    id: `console-${Date.now()}`,
                    label: newConsole.label.trim(),
                    groupKey:
                      newConsole.groupKey ||
                      suggestGroupKey(newConsole.label),
                  },
                ],
              }));
              setNewConsole(emptyConsole());
            }}
          >
            დამატება
          </button>
        </div>
        <p className="admin-muted" style={{ margin: "8px 0 0" }}>
          კალკულატორში გამოჩნდება:{" "}
          {grouped.map((row) => row.label).join(" · ") || "—"}
        </p>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
          gap: 16,
        }}
      >
        <FactorTable
          title="მდგომარეობა"
          hint="მრავლდება ბაზის ფასზე. 1 = კარგი მეორადი."
          rows={config.conditions}
          onChange={(id, patch) => updateFactor("conditions", id, patch)}
          onAdd={() =>
            setConfig((prev) => ({
              ...prev,
              conditions: [...prev.conditions, emptyFactor("cond")],
            }))
          }
          onRemove={(id) =>
            setConfig((prev) => ({
              ...prev,
              conditions: prev.conditions.filter((row) => row.id !== id),
            }))
          }
        />
        <FactorTable
          title="კომპლექტი / აქსესუარები"
          hint="მაგ: მხოლოდ კონსოლი 1, სრული კომპლექტი 1.22"
          rows={config.kits}
          onChange={(id, patch) => updateFactor("kits", id, patch)}
          onAdd={() =>
            setConfig((prev) => ({
              ...prev,
              kits: [...prev.kits, emptyFactor("kit")],
            }))
          }
          onRemove={(id) =>
            setConfig((prev) => ({
              ...prev,
              kits: prev.kits.filter((row) => row.id !== id),
            }))
          }
        />
      </div>
    </div>
  );
}

function FactorTable({
  title,
  hint,
  rows,
  onChange,
  onAdd,
  onRemove,
}: {
  title: string;
  hint: string;
  rows: SellValuationFactor[];
  onChange: (id: string, patch: Partial<SellValuationFactor>) => void;
  onAdd: () => void;
  onRemove: (id: string) => void;
}) {
  return (
    <div className="admin-form" style={{ marginBottom: 0 }}>
      <div className="admin-form-head">
        <h3 style={{ margin: 0 }}>{title}</h3>
        <button type="button" className="admin-btn" onClick={onAdd}>
          დამატება
        </button>
      </div>
      <p className="admin-muted" style={{ margin: "0 0 10px" }}>
        {hint}
      </p>
      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>სახელი</th>
              <th>× მულტ.</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td>
                  <input
                    style={inputStyle}
                    value={row.label}
                    onChange={(e) => onChange(row.id, { label: e.target.value })}
                  />
                </td>
                <td>
                  <input
                    style={inputStyle}
                    type="number"
                    min={0.05}
                    max={3}
                    step={0.01}
                    value={row.multiplier}
                    onChange={(e) =>
                      onChange(row.id, {
                        multiplier: Number(e.target.value) || 0,
                      })
                    }
                  />
                </td>
                <td>
                  <button
                    type="button"
                    className="admin-btn danger"
                    disabled={rows.length <= 1}
                    onClick={() => onRemove(row.id)}
                  >
                    წაშლა
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
