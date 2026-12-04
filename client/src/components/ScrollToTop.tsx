import { useEffect } from "react";
import { useLocation } from "react-router-dom";

/** Jump to top on every route change (instant — never smooth for page nav). */
export default function ScrollToTop() {
  const { pathname, search } = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [pathname, search]);

  return null;
}
