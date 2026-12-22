import { useEffect, useState, type CSSProperties } from "react";
import AdminSaveBanner from "../../components/AdminSaveBanner";
import {
  getShippingSettings,
  updateShippingSettings,
} from "../../services/shippingService";
import { saveErrorMessage, type AdminSaveStatus } from "../../utils/adminSave";
import {
  DEFAULT_SHIPPING_RATES,
  SHIPPING_ZONES,
  type ShippingRates,
  type ShippingZone,
} from "../../utils/shipping";

const inputStyle: CSSProperties = {
  padding: "8px 10px",
  borderRadius: "6px",
  border: "1px solid var(--admin-border-strong, var(--border-strong))",
  background: "var(--admin-input-bg, var(--surface))",
  color: "var(--admin-text, var(--text-h))",
  width: "100%",
  boxSizing: "border-box",
};

const ZONE_TITLES: Record<ShippingZone, string> = {
  tbilisi: "თბილისი",
  periphery: "თბილისის შემოგარენი",
  cities: "დიდი ქალაქები",
  regions: "რეგიონები / სოფლები",
  highland: "მაღალმთიანი",
};

export default function AdminShipping() {
  const [rates, setRates] = useState<ShippingRates>(DEFAULT_SHIPPING_RATES);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<AdminSaveStatus | null>(null);

  useEffect(() => {
    getShippingSettings()
      .then(setRates)
      .catch(() => setRates(DEFAULT_SHIPPING_RATES))
      .finally(() => setLoading(false));
  }, []);

  const patchZone = (
    zone: ShippingZone,
    patch: Partial<ShippingRates["zones"][ShippingZone]>,
  ) => {
    setRates((prev) => ({
      ...prev,
      zones: {
        ...prev.zones,
        [zone]: { ...prev.zones[zone], ...patch },
      },
    }));
  };

  const save = async () => {
    setSaving(true);
    setStatus(null);
    try {
      const saved = await updateShippingSettings(rates);
      setRates(saved);
      setStatus({ kind: "ok", text: "მიწოდების ტარიფები შენახულია" });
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
    <div className="admin-shipping">
      <div className="admin-toolbar">
        <span className="admin-muted">
          მიწოდების ტარიფები ზონების მიხედვით. 0 ₾ = უფასო ამ ზონაზე.
        </span>
        <button
          type="button"
          className="admin-btn"
          onClick={() => void save()}
          disabled={saving}
        >
          {saving ? "ინახება..." : "შენახვა"}
        </button>
      </div>
      {status ? <AdminSaveBanner status={status} /> : null}

      <div className="admin-shipping-grid">
        {SHIPPING_ZONES.map((zone) => (
          <label key={zone} className="admin-shipping-card">
            <strong>{ZONE_TITLES[zone]}</strong>
            <span>ტარიფი ₾</span>
            <input
              type="number"
              min={0}
              step="0.5"
              value={rates.zones[zone].fee}
              onChange={(e) =>
                patchZone(zone, { fee: Math.max(0, Number(e.target.value) || 0) })
              }
              style={inputStyle}
            />
            <span>ვადა</span>
            <input
              type="text"
              value={rates.zones[zone].eta}
              onChange={(e) => patchZone(zone, { eta: e.target.value })}
              style={inputStyle}
            />
          </label>
        ))}
      </div>

      <div className="admin-shipping-promo">
        <label className="admin-shipping-check">
          <input
            type="checkbox"
            checked={rates.freeShippingEnabled}
            onChange={(e) =>
              setRates((prev) => ({
                ...prev,
                freeShippingEnabled: e.target.checked,
              }))
            }
          />
          უფასო მიწოდების პრომო (ყველა ზონა 0 ₾)
        </label>
        <label>
          უფასო მიწოდება ამ თანხიდან (₾)
          <input
            type="number"
            min={0}
            step="1"
            placeholder="ცარიელი = გამორთული"
            value={rates.freeShippingThreshold ?? ""}
            onChange={(e) =>
              setRates((prev) => ({
                ...prev,
                freeShippingThreshold:
                  e.target.value === ""
                    ? null
                    : Math.max(0, Number(e.target.value) || 0),
              }))
            }
            style={inputStyle}
          />
        </label>
      </div>
    </div>
  );
}
