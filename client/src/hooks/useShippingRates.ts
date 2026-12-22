import { useEffect, useState } from "react";
import { getShippingSettings } from "../services/shippingService";
import {
  DEFAULT_SHIPPING_RATES,
  type ShippingRates,
} from "../utils/shipping";

export function useShippingRates() {
  const [rates, setRates] = useState<ShippingRates>(DEFAULT_SHIPPING_RATES);

  useEffect(() => {
    let cancelled = false;
    getShippingSettings()
      .then((next) => {
        if (!cancelled) setRates(next);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  return rates;
}
