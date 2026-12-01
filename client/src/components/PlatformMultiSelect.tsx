import { useEffect, useId, useRef, useState } from "react";
import { brandLabel } from "../utils/platformCatalog";

type Group = {
  brand: string;
  names: string[];
};

function OptionList({
  names,
  selected,
  onToggle,
}: {
  names: string[];
  selected: Set<string>;
  onToggle: (name: string) => void;
}) {
  return (
    <div className="admin-platform-options">
      {names.map((name) => (
        <label key={name} className="admin-platform-option">
          <input
            type="checkbox"
            checked={selected.has(name.toLowerCase())}
            onChange={() => onToggle(name)}
          />
          <span>{name}</span>
        </label>
      ))}
    </div>
  );
}

export default function PlatformMultiSelect({
  groups,
  activeBrand,
  value,
  onChange,
}: {
  groups: Group[];
  activeBrand: string;
  value: string[];
  onChange: (next: string[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const listId = useId();
  const selected = new Set(value.map((item) => item.toLowerCase()));
  const current = activeBrand.toLowerCase();
  const main = groups.find((group) => group.brand.toLowerCase() === current);
  const rest = groups.filter((group) => group.brand.toLowerCase() !== current);
  const triggerLabel =
    value.length === 0
      ? "აირჩიე პლატფორმები"
      : `${value.length} პლატფორმა მონიშნულია`;

  const toggle = (name: string) => {
    const key = name.toLowerCase();
    if (selected.has(key)) {
      onChange(value.filter((item) => item.toLowerCase() !== key));
      return;
    }
    onChange([...value, name]);
  };

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Node) || rootRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="admin-platform-multi" ref={rootRef}>
      <p className="admin-muted" style={{ margin: 0 }}>
        რამდენიმე პლატფორმა შეგიძლია მონიშნო. მაგ: დამტენი — Nintendo DSi და
        Nintendo 3DS. გამოჩნდება ყველა მონიშნულ კატეგორიაში.
      </p>
      {value.length > 0 && (
        <div className="admin-platform-chips">
          {value.map((name) => (
            <button
              key={name}
              type="button"
              className="admin-platform-chip"
              onClick={() => toggle(name)}
              aria-label={`წაშლა: ${name}`}
            >
              {name} ×
            </button>
          ))}
        </div>
      )}
      <div className={`admin-platform-dropdown${open ? " is-open" : ""}`}>
        <button
          type="button"
          className="admin-platform-trigger"
          aria-expanded={open}
          aria-controls={listId}
          onClick={() => setOpen((prev) => !prev)}
        >
          <span>{triggerLabel}</span>
          <span className="admin-platform-caret" aria-hidden>
            ▾
          </span>
        </button>
        {open && (
          <div
            id={listId}
            className="admin-platform-menu"
            role="group"
            aria-label="პლატფორმები"
          >
            {main && (
              <section className="admin-platform-section">
                <h4>{brandLabel(main.brand) || main.brand}</h4>
                <OptionList
                  names={main.names}
                  selected={selected}
                  onToggle={toggle}
                />
              </section>
            )}
            {rest.length > 0 && (
              <details className="admin-platform-more">
                <summary>სხვა ბრენდის პლატფორმები</summary>
                {rest.map((group) => (
                  <section key={group.brand} className="admin-platform-section">
                    <h4>{brandLabel(group.brand) || group.brand}</h4>
                    <OptionList
                      names={group.names}
                      selected={selected}
                      onToggle={toggle}
                    />
                  </section>
                ))}
              </details>
            )}
            {!main && rest.length === 0 && (
              <p className="admin-muted" style={{ margin: 0 }}>
                პლატფორმების სია ცარიელია.
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
