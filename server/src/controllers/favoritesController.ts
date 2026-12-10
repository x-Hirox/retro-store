import type { Response } from "express";
import mongoose from "mongoose";
import type { AuthenticatedRequest } from "../middleware/authMiddleware.js";
import User from "../models/User.js";
import Product from "../models/Product.js";

const MAX_FAVORITES = 200;

function asIdList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of value) {
    const raw = String(item || "").trim();
    if (!mongoose.Types.ObjectId.isValid(raw)) continue;
    if (seen.has(raw)) continue;
    seen.add(raw);
    out.push(raw);
    if (out.length >= MAX_FAVORITES) break;
  }
  return out;
}

function favoritesJson(ids: mongoose.Types.ObjectId[] | string[] | undefined) {
  return (ids || []).map((id) => String(id));
}

export const getFavorites = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  try {
    const user = await User.findById(req.user?.id).select("favorites");
    if (!user) {
      res.status(401).json({ message: "მომხმარებელი ვერ მოიძებნა" });
      return;
    }
    res.json({ favorites: favoritesJson(user.favorites) });
  } catch {
    res.status(500).json({ message: "სერვერის შეცდომა" });
  }
};

/** Replace the full wishlist (used when merging guest localStorage after login). */
export const putFavorites = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  try {
    const user = await User.findById(req.user?.id);
    if (!user) {
      res.status(401).json({ message: "მომხმარებელი ვერ მოიძებნა" });
      return;
    }
    const ids = asIdList(req.body?.favorites ?? req.body?.productIds);
    if (ids.length) {
      const existing = await Product.find({ _id: { $in: ids } })
        .select("_id")
        .lean();
      const ok = new Set(existing.map((row) => String(row._id)));
      user.favorites = ids
        .filter((id) => ok.has(id))
        .map((id) => new mongoose.Types.ObjectId(id));
    } else {
      user.favorites = [];
    }
    await user.save();
    res.json({ favorites: favoritesJson(user.favorites) });
  } catch {
    res.status(500).json({ message: "სერვერის შეცდომა" });
  }
};

/** Toggle one product in / out of the wishlist. */
export const toggleFavorite = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  try {
    const user = await User.findById(req.user?.id);
    if (!user) {
      res.status(401).json({ message: "მომხმარებელი ვერ მოიძებნა" });
      return;
    }
    const productId = String(
      req.body?.productId || req.params?.productId || "",
    ).trim();
    if (!mongoose.Types.ObjectId.isValid(productId)) {
      res.status(400).json({ message: "არასწორი პროდუქტის ID" });
      return;
    }
    const product = await Product.findById(productId).select("_id");
    if (!product) {
      res.status(404).json({ message: "პროდუქტი ვერ მოიძებნა" });
      return;
    }

    const current = favoritesJson(user.favorites);
    const idx = current.indexOf(productId);
    let favorited = false;
    if (idx >= 0) {
      current.splice(idx, 1);
      favorited = false;
    } else {
      if (current.length >= MAX_FAVORITES) {
        res.status(400).json({ message: "ფავორიტების ლიმიტი ამოიწურა" });
        return;
      }
      current.push(productId);
      favorited = true;
    }
    user.favorites = current.map((id) => new mongoose.Types.ObjectId(id));
    await user.save();
    res.json({ favorites: favoritesJson(user.favorites), favorited });
  } catch {
    res.status(500).json({ message: "სერვერის შეცდომა" });
  }
};
