import type { Request, Response } from "express";
import PolicyPage from "../models/PolicyPage.js";
import SiteSettings from "../models/SiteSettings.js";
import {
  ensurePolicyPages,
  POLICY_PAGE_DEFS,
} from "../utils/policyPageSeed.js";
import { clampText } from "../utils/security.js";

function normalizeSlug(raw: unknown) {
  return String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

function fallbackForSlug(slug: string) {
  return POLICY_PAGE_DEFS.find((d) => d.slug === slug) || null;
}

export async function listPolicyPages(_req: Request, res: Response) {
  try {
    await ensurePolicyPages();
    const items = await PolicyPage.find()
      .sort({ slug: 1 })
      .select("slug title updatedAt createdAt")
      .lean();
    res.json(items);
  } catch (err) {
    console.error("listPolicyPages:", err);
    res.status(500).json({ message: "სერვერის შეცდომა" });
  }
}

export async function getPolicyPage(req: Request, res: Response) {
  try {
    await ensurePolicyPages();
    const slug = normalizeSlug(req.params.slug);
    if (!slug) {
      res.status(400).json({ message: "slug აკლია" });
      return;
    }
    let page = await PolicyPage.findOne({ slug }).lean();
    if (!page) {
      const fb = fallbackForSlug(slug);
      if (!fb) {
        res.status(404).json({ message: "გვერდი ვერ მოიძებნა" });
        return;
      }
      res.json({
        slug: fb.slug,
        title: fb.title,
        content: fb.content,
        updatedAt: null,
        createdAt: null,
      });
      return;
    }
    res.json(page);
  } catch (err) {
    console.error("getPolicyPage:", err);
    res.status(500).json({ message: "სერვერის შეცდომა" });
  }
}

export async function upsertPolicyPage(req: Request, res: Response) {
  try {
    await ensurePolicyPages();
    const slug = normalizeSlug(req.params.slug || req.body?.slug);
    if (!slug) {
      res.status(400).json({ message: "slug აკლია" });
      return;
    }
    const title = clampText(String(req.body?.title || "").trim(), 200);
    const content = clampText(String(req.body?.content ?? ""), 100_000);
    if (!title) {
      res.status(400).json({ message: "სათაური აუცილებელია" });
      return;
    }

    const page = await PolicyPage.findOneAndUpdate(
      { slug },
      { $set: { title, content, slug } },
      { new: true, upsert: true, setDefaultsOnInsert: true },
    );

    if (slug === "returns") {
      await SiteSettings.updateOne(
        {},
        { $set: { returnsPolicy: content } },
        { upsert: true },
      );
    }

    res.json(page);
  } catch (err) {
    console.error("upsertPolicyPage:", err);
    res.status(500).json({ message: "სერვერის შეცდომა" });
  }
}

export async function createPolicyPage(req: Request, res: Response) {
  try {
    const slug = normalizeSlug(req.body?.slug || req.body?.title);
    const title = clampText(String(req.body?.title || "").trim(), 200);
    const content = clampText(String(req.body?.content ?? ""), 100_000);
    if (!slug || !title) {
      res.status(400).json({ message: "slug და სათაური აუცილებელია" });
      return;
    }
    const exists = await PolicyPage.findOne({ slug });
    if (exists) {
      res.status(409).json({ message: "ეს გვერდი უკვე არსებობს" });
      return;
    }
    const page = await PolicyPage.create({ slug, title, content });
    if (slug === "returns") {
      await SiteSettings.updateOne(
        {},
        { $set: { returnsPolicy: content } },
        { upsert: true },
      );
    }
    res.status(201).json(page);
  } catch (err) {
    console.error("createPolicyPage:", err);
    res.status(500).json({ message: "სერვერის შეცდომა" });
  }
}

export async function deletePolicyPage(req: Request, res: Response) {
  try {
    const slug = normalizeSlug(req.params.slug);
    if (POLICY_PAGE_DEFS.some((d) => d.slug === slug)) {
      res.status(400).json({
        message: "საბაზისო იურიდიული გვერდის წაშლა შეუძლებელია",
      });
      return;
    }
    const deleted = await PolicyPage.findOneAndDelete({ slug });
    if (!deleted) {
      res.status(404).json({ message: "გვერდი ვერ მოიძებნა" });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    console.error("deletePolicyPage:", err);
    res.status(500).json({ message: "სერვერის შეცდომა" });
  }
}
