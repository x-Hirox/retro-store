import type { Request, Response } from "express";
import {
  loadShippingSettings,
  saveShippingSettings,
} from "../utils/shipping.js";

export async function getShippingSettings(_req: Request, res: Response) {
  try {
    const settings = await loadShippingSettings();
    res.json(settings);
  } catch (err) {
    console.error("getShippingSettings:", err);
    res.status(500).json({ message: "მიწოდების ტარიფები ვერ ჩაიტვირთა" });
  }
}

export async function updateShippingSettings(req: Request, res: Response) {
  try {
    const settings = await saveShippingSettings(req.body || {});
    res.json(settings);
  } catch (err) {
    console.error("updateShippingSettings:", err);
    res.status(500).json({ message: "მიწოდების ტარიფები ვერ შეინახა" });
  }
}
