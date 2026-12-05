import { Router } from "express";
import type { Request, Response } from "express";
import Category from "../models/Category.js";
import { protect, adminOnly } from "../middleware/authMiddleware.js";
import { ensureCategories } from "../utils/seedContent.js";
import { isGiftCategory } from "../utils/categorySeed.js";

const router = Router();

function normalizeSlug(raw: unknown) {
  return String(raw || "")
    .trim()
    .replace(/^\/category\//i, "")
    .replace(/^\/gifts\/?/i, "gifts")
    .replace(/^\/+/, "")
    .trim()
    .slice(0, 80);
}

function cleanCategoryBody(body: Record<string, unknown>, partial = false) {
  const out: Record<string, unknown> = {};
  if (!partial || body.name != null) {
    out.name = String(body.name || "").trim().slice(0, 80);
  }
  if (!partial || body.nameEn != null) {
    out.nameEn = String(body.nameEn || "").trim().slice(0, 80);
  }
  if (!partial || body.slug != null || body.name != null) {
    const slug = normalizeSlug(body.slug || body.name);
    if (slug) out.slug = slug;
  }
  if (!partial || body.order != null) {
    const n = Math.floor(Number(body.order));
    out.order = Number.isFinite(n) ? Math.max(0, Math.min(999, n)) : 0;
  }
  if (!partial || body.showInHeader != null) {
    out.showInHeader = body.showInHeader !== false && body.showInHeader !== "false";
  }
  if (!partial || body.isGift != null) {
    out.isGift = !!body.isGift && body.isGift !== "false";
  } else if (!partial && out.slug) {
    out.isGift = isGiftCategory({
      slug: String(out.slug),
      name: String(out.name || ""),
    });
  }
  return out;
}

router.get("/", async (_req: Request, res: Response) => {
  try {
    await ensureCategories();
    const items = await Category.find().sort({ order: 1, name: 1 });
    res.json(items);
  } catch (error) {
    console.error("categories list:", error);
    res.status(500).json({ message: "სერვერის შეცდომა კატეგორიების წამოღებისას" });
  }
});

router.post("/", protect, adminOnly, async (req: Request, res: Response) => {
  try {
    const data = cleanCategoryBody(req.body || {});
    if (!data.name || !data.slug) {
      return res.status(400).json({ message: "სახელი და სლაგი სავალდებულოა" });
    }
    if (!data.nameEn) data.nameEn = data.name;
    const exists = await Category.findOne({ slug: data.slug });
    if (exists) {
      return res.status(409).json({ message: "ეს სლაგი უკვე არსებობს" });
    }
    if (data.order == null) {
      data.order = await Category.countDocuments();
    }
    const item = await Category.create(data);
    res.status(201).json(item);
  } catch (error) {
    const code = (error as { code?: number }).code;
    res.status(400).json({
      message: code === 11000 ? "ეს სლაგი უკვე არსებობს" : "არასწორი მონაცემები",
    });
  }
});

router.put("/:id", protect, adminOnly, async (req: Request, res: Response) => {
  try {
    const data = cleanCategoryBody(req.body || {}, true);
    if (data.slug) {
      const clash = await Category.findOne({
        slug: data.slug,
        _id: { $ne: req.params.id },
      });
      if (clash) {
        return res.status(409).json({ message: "ეს სლაგი უკვე არსებობს" });
      }
    }
    if (data.isGift == null && (data.slug != null || data.name != null)) {
      const current = await Category.findById(req.params.id);
      if (current) {
        data.isGift = isGiftCategory({
          slug: String(data.slug ?? current.slug),
          name: String(data.name ?? current.name),
          ...(current.isGift != null ? { isGift: current.isGift } : {}),
        });
      }
    }
    const item = await Category.findByIdAndUpdate(req.params.id, data, {
      new: true,
      runValidators: true,
    });
    if (!item) return res.status(404).json({ message: "კატეგორია ვერ მოიძებნა" });
    res.json(item);
  } catch (error) {
    const code = (error as { code?: number }).code;
    res.status(400).json({
      message: code === 11000 ? "ეს სლაგი უკვე არსებობს" : "განახლება ვერ მოხერხდა",
    });
  }
});

router.delete("/:id", protect, adminOnly, async (req: Request, res: Response) => {
  try {
    const item = await Category.findByIdAndDelete(req.params.id);
    if (!item) return res.status(404).json({ message: "კატეგორია ვერ მოიძებნა" });
    res.json({ message: "კატეგორია წაიშალა" });
  } catch {
    res.status(500).json({ message: "წაშლა ვერ მოხერხდა" });
  }
});

export default router;
