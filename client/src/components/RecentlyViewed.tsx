import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import type { IProduct } from "../types";
import { getRecentlyViewedProducts } from "../utils/recentlyViewed";
import ProductCard from "./ProductCard";
import { HOME_ROW_MIN } from "../utils/catalogLists";

export default function RecentlyViewed() {
  const location = useLocation();
  const [items, setItems] = useState<IProduct[]>([]);

  useEffect(() => {
    let alive = true;
    getRecentlyViewedProducts()
      .then((list) => {
        if (alive) setItems(list);
      })
      .catch(() => {
        if (alive) setItems([]);
      });
    return () => {
      alive = false;
    };
  }, [location.pathname]);

  if (items.length < HOME_ROW_MIN) return null;

  return (
    <div style={{ maxWidth: "var(--content-max)", margin: "28px auto", padding: "0 20px" }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 12,
        }}
      >
        <h2
          className="section-title"
          style={{
            color: "var(--text-h)",
            textTransform: "none",
            margin: 0,
          }}
        >
          ბოლოს ნანახი
        </h2>
      </div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))",
          gap: 14,
        }}
      >
        {items.slice(0, 5).map((product) => (
          <ProductCard key={product._id} product={product} />
        ))}
      </div>
    </div>
  );
}
