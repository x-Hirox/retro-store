import { useEffect, useMemo, useState } from "react";
import {
  SELL_VALUATION_FALLBACK,
  estimateSellRange,
  groupedSellConsoles,
  type SellValuationConfig,
} from "../data/sellValuation";
import { getSellValuation } from "../services/contentService";
import { formatGel } from "../utils/pricing";

export default function SellEstimator() {
  const [config, setConfig] = useState<SellValuationConfig>(SELL_VALUATION_FALLBACK);
  const consoles = useMemo(
    () => groupedSellConsoles(config.consoles),
    [config.consoles],
  );
  const [type, setType] = useState("ps2");
  const [cond, setCond] = useState(config.conditions[1]?.id || "used");
  const [kit, setKit] = useState(config.kits[1]?.id || "pad");

  useEffect(() => {
    getSellValuation()
      .then((next) => {
        setConfig(next);
        const grouped = groupedSellConsoles(next.consoles);
        setType((prev) =>
          grouped.some((row) => row.id === prev)
            ? prev
            : grouped[1]?.id || grouped[0]?.id || prev,
        );
        setCond((prev) =>
          next.conditions.some((row) => row.id === prev)
            ? prev
            : next.conditions[1]?.id || next.conditions[0]?.id || prev,
        );
        setKit((prev) =>
          next.kits.some((row) => row.id === prev)
            ? prev
            : next.kits[1]?.id || next.kits[0]?.id || prev,
        );
      })
      .catch(() => setConfig(SELL_VALUATION_FALLBACK));
  }, []);

  const range = useMemo(
    () => estimateSellRange(config, type, cond, kit),
    [config, type, cond, kit],
  );

  return (
    <section className="sell-section sell-estimator" id="sell-estimate">
      <h2>სწრაფი შეფასება</h2>
      <p className="sell-lead">
        აირჩიე ტიპი, მდგომარეობა და კომპლექტი — მიიღებ სავარაუდო დიაპაზონს.
        საბოლოო ფასი შემოწმების შემდეგ დგინდება.
      </p>
      <div className="sell-est-grid">
        <label>
          კონსოლის ტიპი
          <select value={type} onChange={(e) => setType(e.target.value)}>
            {consoles.map((x) => (
              <option key={x.id} value={x.id}>
                {x.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          მდგომარეობა
          <select value={cond} onChange={(e) => setCond(e.target.value)}>
            {config.conditions.map((x) => (
              <option key={x.id} value={x.id}>
                {x.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          კომპლექტაცია
          <select value={kit} onChange={(e) => setKit(e.target.value)}>
            {config.kits.map((x) => (
              <option key={x.id} value={x.id}>
                {x.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="sell-est-out">
        <article>
          <span>ნაღდი</span>
          <strong>
            {formatGel(range.cashMin)} – {formatGel(range.cashMax)}
          </strong>
        </article>
        <article className="is-credit">
          <span>მაღაზიის კრედიტი +{range.creditPct}%</span>
          <strong>
            {formatGel(range.credMin)} – {formatGel(range.credMax)}
          </strong>
        </article>
      </div>
    </section>
  );
}
