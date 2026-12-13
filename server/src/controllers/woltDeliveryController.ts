import type { Request, Response } from "express";
import {
  woltConfig,
  woltDeliveryService,
  type WoltDeliveryAddress,
} from "../services/woltDeliveryService.js";

function addressFromRequest(req: Request): WoltDeliveryAddress {
  const body = (req.body || {}) as WoltDeliveryAddress;
  const q = req.query || {};
  const latRaw = body.lat ?? q.lat;
  const lngRaw = body.lng ?? q.lng;
  const lat = latRaw === undefined || latRaw === "" ? undefined : Number(latRaw);
  const lng = lngRaw === undefined || lngRaw === "" ? undefined : Number(lngRaw);
  return {
    fullName: String(body.fullName || q.fullName || "").trim() || undefined,
    phone: String(body.phone || q.phone || "").trim() || undefined,
    city: String(body.city || q.city || "").trim() || undefined,
    address: String(body.address || q.address || "").trim() || undefined,
    postalCode:
      String(body.postalCode || q.postalCode || "").trim() || undefined,
    lat: Number.isFinite(lat) ? lat : undefined,
    lng: Number.isFinite(lng) ? lng : undefined,
  };
}

/** Public quote for checkout UI (mock-safe; no secrets returned). */
export const getWoltDeliveryQuote = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const address = addressFromRequest(req);
    const quote = await woltDeliveryService.getDeliveryQuote(address);
    const cfg = woltConfig();
    res.status(200).json({
      ...quote,
      provider: "wolt",
      mockMode: cfg.mockMode,
    });
  } catch (err) {
    console.error("Wolt quote:", err);
    res.status(503).json({
      available: false,
      fee: 0,
      currency: "GEL",
      etaMinutesMin: 0,
      etaMinutesMax: 0,
      etaLabelKa: "მიუწვდომელი",
      reasonKa:
        err instanceof Error ? err.message : "Wolt quote ვერ მოხერხდა",
      mock: woltConfig().mockMode,
      quoteId: "",
      provider: "wolt",
      mockMode: woltConfig().mockMode,
    });
  }
};
