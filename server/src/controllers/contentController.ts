import type { Request, Response } from "express";
import Review from "../models/Review.js";
import Faq from "../models/Faq.js";
import ChatQuickReply from "../models/ChatQuickReply.js";
import PlatformCard from "../models/PlatformCard.js";
import CollectionPage from "../models/CollectionPage.js";
import NewsletterSubscriber from "../models/Newsletter.js";
import SiteSettings from "../models/SiteSettings.js";
import ChatMessage from "../models/ChatMessage.js";
import SellQuote from "../models/SellQuote.js";
import User from "../models/User.js";
import { inboxMail, sendEmail } from "../utils/sendEmail.js";
import PageMedia from "../models/PageMedia.js";
import Brand from "../models/Brand.js";
import ArcadeGame from "../models/ArcadeGame.js";
import HeaderNavItem from "../models/HeaderNavItem.js";
import SellValuation from "../models/SellValuation.js";
import {
  ensurePlatformCatalog,
  ensurePageMedia,
  ensureBrandLogos,
  ensureArcadeGames,
  ensureHeaderNavItems,
} from "../utils/seedContent.js";
import { clampText } from "../utils/security.js";
import { normalizeHttpUrl } from "../utils/httpUrl.js";
import {
  ensureSellValuation,
  publicSellValuation,
  sanitizeSellValuation,
} from "../utils/sellValuation.js";

function duplicateError(error: unknown) {
  return (error as { code?: number }).code === 11000;
}

function normalizeBrandSlug(raw: unknown) {
  return String(raw || "")
    .trim()
    .replace(/^\/category\//i, "")
    .replace(/^\/+/, "")
    .trim();
}

function normalizeArcadeSlug(raw: unknown) {
  return String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

function crud(Model: any) {
  return {
    list: async (_req: Request, res: Response) => {
      try {
        if (Model.modelName === "PlatformCard") {
          await ensurePlatformCatalog();
        }
        if (Model.modelName === "PageMedia") {
          try {
            await ensurePageMedia();
          } catch (err) {
            console.error("ensurePageMedia:", err);
          }
        }
        if (Model.modelName === "Brand") {
          await ensureBrandLogos();
        }
        if (Model.modelName === "ArcadeGame") {
          await ensureArcadeGames();
        }
        if (Model.modelName === "HeaderNavItem") {
          await ensureHeaderNavItems();
        }
        const sort = Model.schema.path("order") ? { order: 1 } : { createdAt: -1 };
        const filter =
          Model.modelName === "ArcadeGame" &&
          String(_req.query?.all || "") !== "1"
            ? { enabled: true }
            : {};
        const items = await Model.find(filter).sort(sort);
        res.json(items);
      } catch {
        res.status(500).json({ message: "სერვერის შეცდომა" });
      }
    },
    create: async (req: Request, res: Response) => {
      try {
        if (Model.modelName === "PlatformCard") {
          const brand = String(req.body?.brand || "").trim().toLowerCase();
          const slug = String(req.body?.slug || "").trim().toLowerCase();
          const exists = await Model.findOne({ brand, slug });
          if (exists) {
            res.status(409).json({
              message: "ეს პლატფორმა უკვე არსებობს ამ კატეგორიაში.",
            });
            return;
          }
          req.body.brand = brand;
          req.body.slug = slug;
        }
        if (Model.modelName === "Brand") {
          const slug = normalizeBrandSlug(req.body?.slug || req.body?.name);
          const exists = await Model.findOne({ slug });
          if (exists) {
            res.status(409).json({ message: "ეს ბრენდი უკვე არსებობს." });
            return;
          }
          req.body.slug = slug;
          req.body.name = String(req.body?.name || "").trim();
        }
        if (Model.modelName === "ArcadeGame") {
          const slug = normalizeArcadeSlug(
            req.body?.slug || req.body?.title,
          );
          const exists = await Model.findOne({ slug });
          if (exists) {
            res.status(409).json({ message: "ეს არკადის თამაში უკვე არსებობს." });
            return;
          }
          req.body.slug = slug;
          req.body.title = String(req.body?.title || "").trim();
          req.body.platform = String(req.body?.platform || "").trim();
          req.body.description = String(req.body?.description || "").trim();
          if (req.body.enabled == null) req.body.enabled = true;
        }
        if (Model.modelName === "HeaderNavItem") {
          const cleaned = cleanNavBody(req.body || {});
          if (!cleaned.key || !cleaned.labelKa || !cleaned.href) {
            res.status(400).json({
              message: "key, labelKa და href სავალდებულოა",
            });
            return;
          }
          const exists = await Model.findOne({ key: cleaned.key });
          if (exists) {
            res.status(409).json({ message: "ეს ნავიგაციის key უკვე არსებობს." });
            return;
          }
          if (cleaned.order == null) {
            cleaned.order = await Model.countDocuments();
          }
          const item = await Model.create(cleaned);
          res.status(201).json(item);
          return;
        }
        const item = await Model.create(req.body);
        res.status(201).json(item);
      } catch (error) {
        res.status(400).json({
          message: duplicateError(error)
            ? "ეს პლატფორმა უკვე არსებობს ამ კატეგორიაში."
            : "არასწორი მონაცემები",
        });
      }
    },
    update: async (req: Request, res: Response) => {
      try {
        if (Model.modelName === "PlatformCard") {
          if (req.body?.brand != null) {
            req.body.brand = String(req.body.brand).trim().toLowerCase();
          }
          if (req.body?.slug != null) {
            req.body.slug = String(req.body.slug).trim().toLowerCase();
          }
        }
        if (Model.modelName === "Brand") {
          if (req.body?.name != null) {
            req.body.name = String(req.body.name).trim();
          }
          if (req.body?.slug != null || req.body?.name != null) {
            req.body.slug = normalizeBrandSlug(
              req.body?.slug || req.body?.name,
            );
          }
        }
        if (Model.modelName === "ArcadeGame") {
          if (req.body?.title != null) {
            req.body.title = String(req.body.title).trim();
          }
          if (req.body?.platform != null) {
            req.body.platform = String(req.body.platform).trim();
          }
          if (req.body?.description != null) {
            req.body.description = String(req.body.description).trim();
          }
          if (req.body?.slug != null) {
            req.body.slug = normalizeArcadeSlug(req.body.slug);
          }
        }
        if (Model.modelName === "HeaderNavItem") {
          const cleaned = cleanNavBody(req.body || {}, true);
          if (cleaned.key) {
            const clash = await Model.findOne({
              key: cleaned.key,
              _id: { $ne: req.params.id },
            });
            if (clash) {
              res.status(409).json({ message: "ეს ნავიგაციის key უკვე არსებობს." });
              return;
            }
          }
          const item = await Model.findByIdAndUpdate(req.params.id, cleaned, {
            new: true,
            runValidators: true,
          });
          if (!item) return res.status(404).json({ message: "ვერ მოიძებნა" });
          res.json(item);
          return;
        }
        const item = await Model.findByIdAndUpdate(req.params.id, req.body, {
          new: true,
          runValidators: true,
        });
        if (!item) return res.status(404).json({ message: "ვერ მოიძებნა" });
        res.json(item);
      } catch (error) {
        res.status(400).json({
          message: duplicateError(error)
            ? "ეს პლატფორმა უკვე არსებობს ამ კატეგორიაში."
            : "განახლება ვერ მოხერხდა",
        });
      }
    },
    remove: async (req: Request, res: Response) => {
      try {
        const item = await Model.findByIdAndDelete(req.params.id);
        if (!item) return res.status(404).json({ message: "ვერ მოიძებნა" });
        res.json({ message: "წაიშალა" });
      } catch {
        res.status(500).json({ message: "წაშლა ვერ მოხერხდა" });
      }
    },
  };
}

function cleanNavChildren(raw: unknown): { name: string; slug: string }[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((row) => {
      if (!row || typeof row !== "object") return null;
      const name = String((row as { name?: unknown }).name || "").trim().slice(0, 80);
      const slug = String((row as { slug?: unknown }).slug || "").trim().slice(0, 80);
      if (!name || !slug) return null;
      return { name, slug };
    })
    .filter(Boolean) as { name: string; slug: string }[];
}

function cleanNavBody(body: Record<string, unknown>, partial = false) {
  const out: Record<string, unknown> = {};
  if (!partial || body.key != null) {
    const key = String(body.key || "")
      .trim()
      .slice(0, 80);
    if (key) out.key = key;
  }
  if (!partial || body.labelKa != null) {
    out.labelKa = String(body.labelKa || "").trim().slice(0, 80);
  }
  if (!partial || body.labelEn != null) {
    out.labelEn = String(body.labelEn || "").trim().slice(0, 80);
  }
  if (!partial || body.href != null) {
    let href = String(body.href || "").trim().slice(0, 200);
    if (href && !href.startsWith("/")) href = `/${href}`;
    if (href) out.href = href;
  }
  if (!partial || body.order != null) {
    const n = Math.floor(Number(body.order));
    out.order = Number.isFinite(n) ? Math.max(0, Math.min(999, n)) : 0;
  }
  if (!partial || body.visible != null) {
    out.visible = body.visible !== false && body.visible !== "false";
  }
  if (!partial || body.flyoutBrand != null) {
    out.flyoutBrand = String(body.flyoutBrand || "").trim().slice(0, 80);
  }
  if (!partial || body.linkClass != null) {
    out.linkClass = String(body.linkClass || "").trim().slice(0, 40);
  }
  if (!partial || body.children != null) {
    out.children = cleanNavChildren(body.children);
  }
  if (!partial && !out.labelEn && out.labelKa) {
    out.labelEn = out.labelKa;
  }
  return out;
}

export const reviews = crud(Review);
export const faqs = crud(Faq);
export const chatReplies = crud(ChatQuickReply);
export const platformCards = crud(PlatformCard);
export const pageMedia = crud(PageMedia);
export const brands = crud(Brand);
export const arcadeGames = crud(ArcadeGame);
export const collections = crud(CollectionPage);
export const chatMessages = crud(ChatMessage);
export const navItems = crud(HeaderNavItem);

/** Batch reorder: [{ id, order }, ...] */
export const reorderNavItems = async (req: Request, res: Response) => {
  try {
    const rows = Array.isArray(req.body) ? req.body : req.body?.items;
    if (!Array.isArray(rows) || !rows.length) {
      res.status(400).json({ message: "items მასივი სავალდებულოა" });
      return;
    }
    await Promise.all(
      rows.map(async (row: { id?: string; _id?: string; order?: number }) => {
        const id = String(row.id || row._id || "").trim();
        if (!id) return;
        const n = Math.floor(Number(row.order));
        const order = Number.isFinite(n) ? Math.max(0, Math.min(999, n)) : 0;
        await HeaderNavItem.findByIdAndUpdate(id, { order });
      }),
    );
    await ensureHeaderNavItems();
    const items = await HeaderNavItem.find().sort({ order: 1 });
    res.json(items);
  } catch {
    res.status(500).json({ message: "რიგის შენახვა ვერ მოხერხდა" });
  }
};

export const listPlatformCardsByBrand = async (req: Request, res: Response) => {
  try {
    await ensurePlatformCatalog();
    const brand = decodeURIComponent(String(req.params.brand || ""))
      .toLowerCase()
      .trim();
    const cards = await PlatformCard.find({ brand }).sort({ order: 1 });
    res.json(cards);
  } catch {
    res.status(500).json({ message: "სერვერის შეცდომა" });
  }
};

export const getCollectionByBrand = async (req: Request, res: Response) => {
  try {
    const brand = decodeURIComponent(String(req.params.brand || ""))
      .toLowerCase()
      .trim();
    const page = await CollectionPage.findOne({ brand });
    res.json(page || null);
  } catch {
    res.status(500).json({ message: "სერვერის შეცდომა" });
  }
};

export const updatePageMedia = async (req: Request, res: Response) => {
  try {
    const imageUrl = String(req.body?.imageUrl || "").trim();
    const item = await PageMedia.findByIdAndUpdate(
      req.params.id,
      { $set: { imageUrl } },
      { new: true, runValidators: true },
    );
    if (!item) {
      res.status(404).json({ message: "ვერ მოიძებნა" });
      return;
    }
    res.json(item);
  } catch {
    res.status(400).json({ message: "სურათი ვერ განახლდა" });
  }
};

export const getSettings = async (_req: Request, res: Response) => {
  try {
    let settings = await SiteSettings.findOne();
    if (!settings) settings = await SiteSettings.create({});
    res.json(settings);
  } catch {
    res.status(500).json({ message: "სერვერის შეცდომა" });
  }
};

const SOCIAL_URL_KEYS = [
  "socialInstagram",
  "socialFacebook",
  "socialTiktok",
  "socialYoutube",
  "socialX",
] as const;

const SETTINGS_TEXT_KEYS = [
  "chatGreeting",
  "chatSubtitle",
  "newsletterTitle",
  "newsletterButton",
  "footerPhone",
  "footerEmail",
  "footerHours",
  "footerAddress",
  "returnsPolicy",
] as const;

export const getSellValuation = async (_req: Request, res: Response) => {
  try {
    const doc = await ensureSellValuation();
    res.json(publicSellValuation(doc));
  } catch {
    res.status(500).json({ message: "სერვერის შეცდომა" });
  }
};

export const updateSellValuation = async (req: Request, res: Response) => {
  try {
    const next = sanitizeSellValuation(req.body);
    if (!next.consoles.length) {
      res.status(400).json({ message: "ერთი კონსოლი მაინც უნდა იყოს" });
      return;
    }
    const doc = await SellValuation.findOneAndUpdate(
      {},
      { $set: next },
      { new: true, upsert: true, runValidators: true },
    );
    res.json(publicSellValuation(doc || next));
  } catch (err) {
    console.error("updateSellValuation:", err);
    res.status(400).json({
      message:
        err instanceof Error && err.message
          ? `შეფასება ვერ შეინახა: ${err.message}`
          : "შეფასება ვერ შეინახა",
    });
  }
};

export const updateSettings = async (req: Request, res: Response) => {
  try {
    const incoming = (req.body || {}) as Record<string, unknown>;
    const $set: Record<string, unknown> = { socialDefaultsApplied: true };
    for (const key of SETTINGS_TEXT_KEYS) {
      if (key in incoming) {
        $set[key] = clampText(
          incoming[key],
          key === "returnsPolicy" ? 20000 : 8000,
        );
      }
    }
    for (const key of SOCIAL_URL_KEYS) {
      if (key in incoming) $set[key] = normalizeHttpUrl(incoming[key]);
    }
    if (Array.isArray(incoming.extraSocials)) {
      $set.extraSocials = incoming.extraSocials
        .map((row) => {
          const item = (row || {}) as { label?: unknown; url?: unknown };
          return {
            label: clampText(item.label, 40),
            url: normalizeHttpUrl(item.url),
          };
        })
        .filter((row) => row.label && row.url)
        .slice(0, 12);
    }
    const settings = await SiteSettings.findOneAndUpdate(
      {},
      { $set },
      { new: true, upsert: true, runValidators: true },
    );
    res.json(settings);
  } catch (err) {
    console.error("updateSettings:", err);
    res.status(400).json({
      message:
        err instanceof Error && err.message
          ? `პარამეტრები ვერ განახლდა: ${err.message}`
          : "პარამეტრები ვერ განახლდა",
    });
  }
};

export const subscribeNewsletter = async (req: Request, res: Response) => {
  try {
    const email = String(req.body.email || "")
      .trim()
      .toLowerCase();
    if (!email || !email.includes("@")) {
      return res.status(400).json({ message: "ჩაწერე სწორი ელფოსტა" });
    }
    const existing = await NewsletterSubscriber.findOne({ email });
    if (existing) {
      return res.json({ message: "ეს ელფოსტა უკვე დარეგისტრირებულია" });
    }
    await NewsletterSubscriber.create({ email });
    res.status(201).json({ message: "გმადლობთ! ფასდაკლება გამოგეგზავნებათ." });
  } catch {
    res.status(500).json({ message: "რეგისტრაცია ვერ მოხერხდა" });
  }
};

export const listSubscribers = async (_req: Request, res: Response) => {
  try {
    const items = await NewsletterSubscriber.find().sort({ createdAt: -1 });
    res.json(items);
  } catch {
    res.status(500).json({ message: "სერვერის შეცდომა" });
  }
};

function scoreMatch(text: string, query: string) {
  const words = query
    .toLowerCase()
    .split(/\s+/)
    .filter((w) => w.length > 2);
  const hay = text.toLowerCase();
  return words.reduce((sum, w) => sum + (hay.includes(w) ? 1 : 0), 0);
}

export const askChat = async (req: Request, res: Response) => {
  try {
    const message = String(req.body.message || "").trim().slice(0, 400);
    if (!message) {
      return res.status(400).json({ message: "შეტყობინება ცარიელია" });
    }

    const [faqItems, replies] = await Promise.all([
      Faq.find(),
      ChatQuickReply.find(),
    ]);

    let best = { reply: "", score: 0 };

    for (const faq of faqItems) {
      const score =
        scoreMatch(`${faq.question} ${faq.answer}`, message) * 2 +
        (faq.question.toLowerCase().includes(message.toLowerCase()) ? 3 : 0);
      if (score > best.score) best = { reply: faq.answer, score };
    }

    for (const item of replies) {
      const score = scoreMatch(
        `${item.title} ${item.description} ${item.reply}`,
        message,
      );
      if (score > best.score) best = { reply: item.reply, score };
    }

    const autoReply =
      best.score > 0
        ? best.reply
        : "გმადლობთ შეტყობინებისთვის! გუნდი მალე გიპასუხებთ. ამასობაში შეგიძლია FAQ ან კატეგორიები ნახო.";

    const visitorEmail = String(req.body.email || "").trim();
    const visitorName = String(req.body.visitorName || "სტუმარი").trim() || "სტუმარი";

    await ChatMessage.create({
      visitorName,
      email: visitorEmail,
      message,
      reply: autoReply,
    });

    if (req.body.notify !== false) {
      try {
        await sendEmail({
          email: inboxMail(),
          replyTo: visitorEmail || inboxMail(),
          subject: `RetroBit ჩატი — ${visitorName}`,
          message: `სტუმარი: ${visitorName}\nმეილი: ${visitorEmail || "არ არის"}\n\n${message}`,
        });
      } catch (error) {
        console.error("Chat email error:", error);
      }
    }

    res.json({ reply: autoReply });
  } catch {
    res.status(500).json({ message: "ჩატი ამ მომენტში მიუწვდომელია" });
  }
};

export const submitSellQuote = async (req: Request, res: Response) => {
  try {
    const name = String(req.body.name || "").trim();
    const phone = String(req.body.phone || "").trim();
    const items = Array.isArray(req.body.items) ? req.body.items.slice(0, 40) : [];
    if (!name || !phone || !items.length) {
      res.status(400).json({ message: "სახელი, ტელეფონი და ერთი ნივთი მაინც საჭიროა." });
      return;
    }
    const quote = await SellQuote.create({
      name,
      phone,
      email: String(req.body.email || "").trim(),
      city: String(req.body.city || "").trim(),
      payout: String(req.body.payout || "cash"),
      comment: String(req.body.comment || "").slice(0, 1000),
      items: items.map((item: { brand?: string; name?: string; condition?: string; qty?: number }) => ({
        brand: String(item.brand || "").slice(0, 40),
        name: String(item.name || "").slice(0, 120),
        condition: String(item.condition || "used").slice(0, 40),
        qty: Math.max(1, Number(item.qty) || 1),
      })),
    });

    const lines = quote.items
      .map((item) => `• ${item.brand} — ${item.name} (${item.condition}) x${item.qty}`)
      .join("\n");
    try {
      await sendEmail({
        email: inboxMail(),
        replyTo: quote.email || inboxMail(),
        subject: `RetroBit — გაყიდვის შეთავაზება: ${name}`,
        message: `${name}\n${phone}\n${quote.email}\n${quote.city}\nგადახდა: ${quote.payout}\n\n${lines}\n\n${quote.comment}`,
      });
    } catch (error) {
      console.error("Sell quote email error:", error);
    }
    res.status(201).json({ ok: true, id: quote._id });
  } catch {
    res.status(400).json({ message: "შეთავაზება ვერ გაიგზავნა." });
  }
};

export const listSellQuotes = async (_req: Request, res: Response) => {
  try {
    const items = await SellQuote.find().sort({ createdAt: -1 }).limit(100);
    res.json(items);
  } catch {
    res.status(500).json({ message: "სერვერის შეცდომა" });
  }
};

export const approveSellQuote = async (req: Request, res: Response) => {
  try {
    const quote = await SellQuote.findById(req.params.id);
    if (!quote) {
      res.status(404).json({ message: "მოთხოვნა ვერ მოიძებნა" });
      return;
    }
    if (quote.status === "approved") {
      res.status(400).json({ message: "ეს მოთხოვნა უკვე დამტკიცებულია" });
      return;
    }

    const email = String(req.body.email || quote.email || "")
      .trim()
      .toLowerCase();
    const creditAmount = Math.round(Number(req.body.creditAmount) * 100) / 100;
    if (!email) {
      res.status(400).json({ message: "მომხმარებლის ელფოსტა საჭიროა" });
      return;
    }
    if (!Number.isFinite(creditAmount) || creditAmount <= 0) {
      res.status(400).json({ message: "კრედიტის თანხა უნდა იყოს 0-ზე მეტი" });
      return;
    }

    const user = await User.findOneAndUpdate(
      { email },
      { $inc: { store_credit_balance: creditAmount } },
      { new: true },
    );
    if (!user) {
      res.status(404).json({ message: "ამ ელფოსტით ანგარიში ვერ მოიძებნა" });
      return;
    }

    quote.status = "approved";
    quote.creditAmount = creditAmount;
    quote.creditedEmail = email;
    quote.creditedAt = new Date();
    await quote.save();

    res.json({
      quote,
      store_credit_balance: Math.max(0, Number(user.store_credit_balance) || 0),
    });
  } catch {
    res.status(400).json({ message: "მოთხოვნა ვერ დამტკიცდა" });
  }
};
