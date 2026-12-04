import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useLang } from "../i18n/LanguageContext";
import { getBrands } from "../services/contentService";
import type { IBrand } from "../types";

const FALLBACK_BRANDS: IBrand[] = [
  { _id: "nintendo", name: "Nintendo", slug: "Nintendo", imageUrl: "/nintendo.svg", order: 0 },
  {
    _id: "playstation",
    name: "PlayStation",
    slug: "PlayStation",
    imageUrl: "/playstation.svg",
    order: 1,
  },
  { _id: "xbox", name: "Xbox", slug: "Xbox", imageUrl: "/xbox.svg", order: 2 },
  { _id: "sega", name: "Sega", slug: "Sega", imageUrl: "/sega.svg", order: 3 },
];

function brandPath(slug: string) {
  const value = String(slug || "").trim();
  if (!value) return "/";
  if (value.startsWith("/")) return value;
  return `/category/${encodeURIComponent(value)}`;
}

export default function BrandsSection() {
  const navigate = useNavigate();
  const { t } = useLang();
  const [brands, setBrands] = useState<IBrand[]>(FALLBACK_BRANDS);

  useEffect(() => {
    getBrands()
      .then((data) => {
        if (data?.length) setBrands(data);
      })
      .catch(() => setBrands(FALLBACK_BRANDS));
  }, []);

  return (
    <section className="brands-strip section-gutter" aria-label={t("shopByBrand")}>
      <h2 className="section-title brands-strip-title">{t("shopByBrand")}</h2>
      <div className="brands-strip-row">
        {brands.map((brand) => (
          <button
            key={brand._id || brand.slug}
            type="button"
            className="brands-strip-logo"
            onClick={() => navigate(brandPath(brand.slug || brand.name))}
          >
            <img src={brand.imageUrl} alt={brand.name} />
          </button>
        ))}
      </div>
    </section>
  );
}
