import { useEffect, useMemo, useRef, useState } from "react";
import {
  SHIPPING_OPTIONS,
  type ShippingOption,
} from "../utils/shipping";

type CityPickerProps = {
  value: string;
  onChange: (value: string) => void;
  invalid?: boolean;
  options?: ShippingOption[];
};

export default function CityPicker({
  value,
  onChange,
  invalid,
  options = SHIPPING_OPTIONS,
}: CityPickerProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const rootRef = useRef<HTMLDivElement | null>(null);
  const searchRef = useRef<HTMLInputElement | null>(null);

  const selected = useMemo(
    () => options.find((opt) => opt.value === value) || null,
    [options, value],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        opt.value.toLowerCase().includes(q),
    );
  }, [options, query]);

  useEffect(() => {
    if (!open) return;
    const id = window.setTimeout(() => searchRef.current?.focus(), 20);
    const onPointer = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (!rootRef.current?.contains(target)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(id);
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const pick = (opt: ShippingOption) => {
    onChange(opt.value);
    setOpen(false);
    setQuery("");
  };

  return (
    <div
      ref={rootRef}
      className={`city-picker${open ? " is-open" : ""}${invalid ? " is-invalid" : ""}`}
    >
      <button
        type="button"
        className="city-picker-toggle"
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => setOpen((v) => !v)}
      >
        <span className="city-picker-toggle-copy">
          <span className="city-picker-kicker">აირჩიეთ ქალაქი</span>
          <strong>{selected?.label || "ქალაქი / რეგიონი"}</strong>
        </span>
        <span className="city-picker-chevron" aria-hidden>
          ▾
        </span>
      </button>

      {open ? (
        <div className="city-picker-panel" role="listbox" aria-label="ქალაქები">
          <label className="city-picker-search">
            <span aria-hidden>🔍</span>
            <input
              ref={searchRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ძიება"
              autoComplete="off"
            />
          </label>
          <ul className="city-picker-list">
            {filtered.length === 0 ? (
              <li className="city-picker-empty">ქალაქი ვერ მოიძებნა</li>
            ) : (
              filtered.map((opt) => {
                const active = opt.value === value;
                return (
                  <li key={opt.value}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={active}
                      className={active ? "is-active" : undefined}
                      onClick={() => pick(opt)}
                    >
                      {opt.label}
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
