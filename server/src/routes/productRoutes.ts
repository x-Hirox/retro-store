import { Router } from "express";
import type { Request, Response } from "express";
import mongoose from "mongoose";
import Product from "../models/Product.js";
import Category from "../models/Category.js";
import { protect, adminOnly } from "../middleware/authMiddleware.js";
import { escapeRegex } from "../utils/security.js";
import { parseTags } from "../utils/tags.js";
import { parseCondition } from "../seo/productCondition.js";
import { parseKind } from "../seo/productKind.js";
import { matchProduct } from "../seo/productUrl.js";
import { cleanPlatforms } from "../utils/productPlatforms.js";
import { isGiftCategory } from "../utils/categorySeed.js";
import { cleanYoutubeUrl } from "../utils/youtube.js";
import { resolveSoldAt } from "../utils/soldAt.js";

const router = Router();

const GIFT_TAGS = new Set(["საჩუქარი", "gift"]);
const CANONICAL_GIFT_TAG = "საჩუქარი";

function isGiftTag(tag: unknown) {
  return GIFT_TAGS.has(String(tag || "").trim().toLowerCase());
}

function syncGiftTags(tags: string[], showInGifts: boolean): string[] {
  const without = tags.filter((tag) => !isGiftTag(tag));
  if (!showInGifts) return without;
  return parseTags([...without, CANONICAL_GIFT_TAG]);
}

function cleanCategoryIds(value: unknown): mongoose.Types.ObjectId[] {
  if (!Array.isArray(value)) return [];
  const out: mongoose.Types.ObjectId[] = [];
  const seen = new Set<string>();
  for (const item of value) {
    const raw = String(item || "").trim();
    if (!mongoose.Types.ObjectId.isValid(raw)) continue;
    if (seen.has(raw)) continue;
    seen.add(raw);
    out.push(new mongoose.Types.ObjectId(raw));
    if (out.length >= 24) break;
  }
  return out;
}

async function resolveGiftMembership(categoryIds: mongoose.Types.ObjectId[]) {
  if (!categoryIds.length) return false;
  // Avoid `$in` — mongoose sanitizeFilter treats it as a literal value.
  const cats = await Category.find({
    $or: categoryIds.map((id) => ({ _id: id })),
  })
    .select("slug name isGift")
    .lean();
  return cats.some((cat) => isGiftCategory(cat));
}

function cleanImages(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const out: string[] = [];
  for (const item of value) {
    const url = String(item || "").trim();
    if (!/^https?:\/\//i.test(url) || url.length > 500) continue;
    if (!out.includes(url)) out.push(url);
    if (out.length >= 8) break;
  }
  return out;
}

function cleanHex(value: unknown): string {
  const hex = String(value || "").trim();
  if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(hex)) return hex;
  return "#111111";
}

function cleanStock(value: unknown): number {
  const n = Math.floor(Number(value));
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(999, n);
}

function optionalPrice(value: unknown): number | null {
  if (value === "" || value == null) return null;
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.round(Math.min(99999, n) * 100) / 100;
}

function optionalDiscount(value: unknown): number | null {
  if (value === "" || value == null) return null;
  const n = Math.floor(Number(value));
  if (!Number.isFinite(n)) return null;
  return Math.min(90, Math.max(0, n));
}

function cleanColors(value: unknown): {
  name: string;
  hex: string;
  imageUrl: string;
  stock: number;
  price: number | null;
  discount: number | null;
}[] {
  if (!Array.isArray(value)) return [];
  const out: {
    name: string;
    hex: string;
    imageUrl: string;
    stock: number;
    price: number | null;
    discount: number | null;
  }[] = [];
  const seen = new Set<string>();
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const row = item as {
      name?: unknown;
      hex?: unknown;
      imageUrl?: unknown;
      stock?: unknown;
      price?: unknown;
      discount?: unknown;
    };
    const name = String(row.name || "").trim().slice(0, 40);
    if (!name || seen.has(name.toLowerCase())) continue;
    const imageUrl = String(row.imageUrl || "").trim();
    if (imageUrl && (!/^https?:\/\//i.test(imageUrl) || imageUrl.length > 500)) {
      continue;
    }
    seen.add(name.toLowerCase());
    out.push({
      name,
      hex: cleanHex(row.hex),
      imageUrl,
      stock: cleanStock(row.stock),
      price: optionalPrice(row.price),
      discount: optionalDiscount(row.discount),
    });
    if (out.length >= 8) break;
  }
  return out;
}

// ყველა პროდუქტის წამოღება (GET) - ღიაა ყველასთვის
router.get("/", async (req: Request, res: Response) => {
  try {
    const products = await Product.find();
    res.json(products);
  } catch (error) {
    res
      .status(500)
      .json({ message: "სერვერის შეცდომა პროდუქტების წამოღებისას" });
  }
});

// პროდუქტების ძებნა (SEARCH) - ღიაა ყველასთვის
router.get("/search", async (req: Request, res: Response) => {
  try {
    const query = escapeRegex(String(req.query.q || "").slice(0, 80));
    if (!query) {
      return res.json([]);
    }
    const products = await Product.find({
      $or: [
        { title: { $regex: query, $options: "i" } },
        { description: { $regex: query, $options: "i" } },
        { category: { $regex: query, $options: "i" } },
        { platform: { $regex: query, $options: "i" } },
        { platforms: { $regex: query, $options: "i" } },
        { genre: { $regex: query, $options: "i" } },
        { tags: { $regex: query, $options: "i" } },
      ],
    }).limit(40);
    res.json(products);
  } catch (error) {
    console.error("შეცდომა ძებნისას:", error);
    res.status(500).json({ message: "სერვერის შეცდომა ძებნისას" });
  }
});

// კონკრეტული პროდუქტის წამოღება ID-ით ან slug-ით (GET)
router.get("/:id", async (req: Request, res: Response) => {
  try {
    const param = String(req.params.id || "");
    let product = null;
    if (/^[a-f0-9]{24}$/i.test(param)) {
      product = await Product.findById(param);
    }
    if (!product) {
      const all = await Product.find().lean();
      product = matchProduct(all, param) || null;
    }
    if (!product) {
      return res.status(404).json({ message: "პროდუქტი ვერ მოიძებნა" });
    }
    res.json(product);
  } catch (error) {
    console.error("შეცდომა ძებნისას:", error);
    res.status(500).json({ message: "სერვერის შეცდომა" });
  }
});

// ==========================================
// დაცული მარშრუტები (მხოლოდ ადმინისთვის!)
// ==========================================

// ახალი პროდუქტის დამატება (POST)
router.post("/", protect, adminOnly, async (req: Request, res: Response) => {
  try {
    const {
      title,
      description,
      price,
      category,
      categoryIds,
      imageUrl,
      images,
      youtubeUrl,
      stock,
      discount,
      isHeroBanner,
      platform,
      platforms,
      genre,
      tags,
      isBestSeller,
      colors,
      colorName,
      colorHex,
      condition,
      kind,
    } = req.body;

    const nextColors = cleanColors(colors);
    const nextStock = nextColors.length
      ? nextColors.reduce((sum, item) => sum + item.stock, 0)
      : Math.max(0, Math.floor(Number(stock) || 0));
    const nextColorName =
      nextColors.length > 0
        ? nextColors[0].name
        : String(colorName || "").trim().slice(0, 40);
    const nextColorHex =
      nextColors.length > 0
        ? nextColors[0].hex
        : nextColorName
          ? cleanHex(colorHex)
          : "";
    // Empty platforms allowed for gifts / accessories / general categories.
    const nextPlatforms = isHeroBanner
      ? []
      : cleanPlatforms(platforms, platform);
    const nextCategoryIds = isHeroBanner ? [] : cleanCategoryIds(categoryIds);
    const giftFromCats = isHeroBanner
      ? false
      : await resolveGiftMembership(nextCategoryIds);
    const nextTags = isHeroBanner
      ? []
      : syncGiftTags(parseTags(tags), giftFromCats);
    const nextKind = isHeroBanner
      ? ""
      : parseKind(kind) || (giftFromCats ? "other" : "");
    // Mongoose `category` is required — gifts must not save as "".
    let nextCategory = String(category || "").trim();
    if (!isHeroBanner && giftFromCats && !nextCategory) {
      nextCategory = "Gifts";
    }
    const nextYoutubeUrl = isHeroBanner ? "" : cleanYoutubeUrl(youtubeUrl);

    const newProduct = new Product({
      title,
      description,
      price,
      category: nextCategory,
      categoryIds: nextCategoryIds,
      imageUrl,
      images: cleanImages(images),
      youtubeUrl: nextYoutubeUrl,
      colors: nextColors,
      colorName: nextColorName,
      colorHex: nextColorHex,
      stock: nextStock,
      discount: discount || 0,
      isHeroBanner: !!isHeroBanner,
      platform: nextPlatforms[0] || "",
      platforms: nextPlatforms,
      genre: genre || "",
      tags: nextTags,
      condition: isHeroBanner ? "" : parseCondition(condition),
      kind: nextKind,
      isBestSeller: !!isBestSeller,
      soldAt: resolveSoldAt(nextStock, null),
    });

    const savedProduct = await newProduct.save();
    res.status(201).json(savedProduct);
  } catch (error) {
    console.error("product POST:", error);
    const detail =
      error && typeof error === "object" && "message" in error
        ? String((error as { message?: string }).message || "").trim()
        : "";
    res.status(400).json({
      message: detail
        ? `არასწორი მონაცემები პროდუქტის დამატებისას: ${detail}`
        : "არასწორი მონაცემები პროდუქტის დამატებისას",
    });
  }
});

// პროდუქტის განახლება / რედაქტირება (PUT)
router.put("/:id", protect, adminOnly, async (req: Request, res: Response) => {
  try {
    const {
      title,
      description,
      price,
      category,
      categoryIds,
      imageUrl,
      images,
      youtubeUrl,
      stock,
      discount,
      isHeroBanner,
      platform,
      platforms,
      genre,
      tags,
      isBestSeller,
      colors,
      colorName,
      colorHex,
      condition,
      kind,
    } = req.body;
    const nextColors = cleanColors(colors);
    const nextStock = nextColors.length
      ? nextColors.reduce((sum, item) => sum + item.stock, 0)
      : Math.max(0, Math.floor(Number(stock) || 0));
    const nextColorName =
      nextColors.length > 0
        ? nextColors[0].name
        : String(colorName || "").trim().slice(0, 40);
    const nextColorHex =
      nextColors.length > 0
        ? nextColors[0].hex
        : nextColorName
          ? cleanHex(colorHex)
          : "";
    // Empty platforms OK for gifts / accessories / general categories.
    const nextPlatforms = isHeroBanner
      ? []
      : cleanPlatforms(platforms, platform);
    const categoryIdsProvided = Object.prototype.hasOwnProperty.call(
      req.body || {},
      "categoryIds",
    );
    const nextCategoryIds = isHeroBanner
      ? []
      : categoryIdsProvided
        ? cleanCategoryIds(categoryIds)
        : undefined;
    let nextTags = isHeroBanner ? [] : parseTags(tags);
    let giftFromCats = false;
    if (!isHeroBanner && nextCategoryIds) {
      giftFromCats = await resolveGiftMembership(nextCategoryIds);
      nextTags = syncGiftTags(nextTags, giftFromCats);
    }
    const nextKind = isHeroBanner
      ? ""
      : parseKind(kind) || (giftFromCats ? "other" : "");
    let nextCategory = String(category || "").trim();
    if (!isHeroBanner && giftFromCats && !nextCategory) {
      nextCategory = "Gifts";
    }
    const nextYoutubeUrl = isHeroBanner ? "" : cleanYoutubeUrl(youtubeUrl);
    const existing = await Product.findById(req.params.id).select("soldAt");
    if (!existing) {
      return res.status(404).json({ message: "პროდუქტი ვერ მოიძებნა" });
    }
    const patch: Record<string, unknown> = {
      title,
      description,
      price,
      category: nextCategory,
      imageUrl,
      images: cleanImages(images),
      youtubeUrl: nextYoutubeUrl,
      colors: nextColors,
      colorName: nextColorName,
      colorHex: nextColorHex,
      stock: nextStock,
      discount: discount || 0,
      isHeroBanner: !!isHeroBanner,
      platform: nextPlatforms[0] || "",
      platforms: nextPlatforms,
      genre: genre || "",
      tags: nextTags,
      condition: isHeroBanner ? "" : parseCondition(condition),
      kind: nextKind,
      isBestSeller: !!isBestSeller,
      soldAt: resolveSoldAt(nextStock, existing.soldAt),
    };
    if (isHeroBanner || nextCategoryIds) {
      patch.categoryIds = nextCategoryIds || [];
    }
    const updatedProduct = await Product.findByIdAndUpdate(
      req.params.id,
      patch,
      { new: true, runValidators: true },
    );
    if (!updatedProduct) {
      return res.status(404).json({ message: "პროდუქტი ვერ მოიძებნა" });
    }
    res.json(updatedProduct);
  } catch (error) {
    console.error("product PUT:", error);
    const detail =
      error && typeof error === "object" && "message" in error
        ? String((error as { message?: string }).message || "").trim()
        : "";
    res.status(400).json({
      message: detail
        ? `არასწორი მონაცემები პროდუქტის განახლებისას: ${detail}`
        : "არასწორი მონაცემები პროდუქტის განახლებისას",
    });
  }
});

// პროდუქტის წაშლა (DELETE)
router.delete(
  "/:id",
  protect,
  adminOnly,
  async (req: Request, res: Response) => {
    try {
      const deletedProduct = await Product.findByIdAndDelete(req.params.id);
      if (!deletedProduct) {
        return res.status(404).json({ message: "პროდუქტი ვერ მოიძებნა" });
      }
      res.json({ message: "პროდუქტი წარმატებით წაიშალა" });
    } catch (error) {
      res.status(500).json({ message: "სერვერის შეცდომა წაშლისას" });
    }
  },
);

export default router;
