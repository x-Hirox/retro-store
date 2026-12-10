import Review from "../models/Review.js";
import Faq from "../models/Faq.js";
import ChatQuickReply from "../models/ChatQuickReply.js";
import PlatformCard from "../models/PlatformCard.js";
import CollectionPage from "../models/CollectionPage.js";
import SiteSettings from "../models/SiteSettings.js";
import PageMedia from "../models/PageMedia.js";
import Brand from "../models/Brand.js";
import ArcadeGame from "../models/ArcadeGame.js";
import Category from "../models/Category.js";
import HeaderNavItem from "../models/HeaderNavItem.js";
import Product from "../models/Product.js";
import { PLATFORM_SEED, isGenericBrandLogo } from "./platformSeed.js";
import { HOME_PAGE_MEDIA_KEYS, PAGE_MEDIA_SEED } from "./pageMediaSeed.js";
import { BRAND_SEED } from "./brandSeed.js";
import { ARCADE_GAME_SEED } from "./arcadeGameSeed.js";
import { CATEGORY_SEED, isGiftCategory } from "./categorySeed.js";
import { HEADER_NAV_SEED } from "./navSeed.js";
import { parseKind } from "../seo/productKind.js";

export async function seedContentIfEmpty() {
  if ((await SiteSettings.countDocuments()) === 0) {
    await SiteSettings.create({});
  }
  const settings = await SiteSettings.findOne();
  if (settings) {
    const phone = String(settings.footerPhone || "").replace(/\s|-/g, "");
    const email = String(settings.footerEmail || "");
    const $set: Record<string, string | boolean> = {};
    if (!phone || /555000000/.test(phone) || phone === "+995555000000") {
      $set.footerPhone = "+995 595 95 00 39";
    }
    if (!email || /help@retrobit\.ge/i.test(email)) {
      $set.footerEmail = "retrobit.support@gmail.com";
    }
    if (!settings.socialDefaultsApplied) {
      if (!String(settings.socialInstagram || "").trim()) {
        $set.socialInstagram = "https://www.instagram.com/retrobit.ge/";
      }
      if (!String(settings.socialFacebook || "").trim()) {
        $set.socialFacebook = "https://www.facebook.com/share/1FpqzDEqaE/";
      }
      if (!String(settings.socialTiktok || "").trim()) {
        $set.socialTiktok = "https://www.tiktok.com/@retrobit.ge";
      }
      $set.socialDefaultsApplied = true;
    }
    if (!String(settings.returnsPolicy || "").trim()) {
      $set.returnsPolicy = `დაბრუნება — RetroBit (დისტანციური ყიდვა)

14 კალენდარული დღე მიღებიდან: თუ ნივთი არ გამოგიყენებია, შეფუთვა/სეილი და კომპლექტი სრულია, შეგიძლია დაბრუნება. ჩვენი შეცდომის გარეშე მიწოდების ხარჯი, როგორც წესი, მყიდველს რჩება.

გახსნილი, გამოყენებული, დაზიანებული, არასრული კომპლექტი, მოხსნილი სეილი ან მეორადი ნივთი, რომლის მდგომარეობაც შეიცვალა მიღების შემდეგ — სრული თანხა არ ბრუნდება. შეგვიძლია უარი ან თანხის შემცირება რეალური გაუფასურების მიხედვით (შემოწმებით), და არა ფიქსირებული „ჯარიმით“.

დალუქული პროგრამა/დისკი გახსნის შემდეგ, ჰიგიენური ნივთები და ინდივიდუალური შეკვეთა დაბრუნებას არ ექვემდებარება.

კურიერთან უარი ან გამოუცხადებლობა: შეკვეთა უქმდება, მარაგი ბრუნდება; გაცდენილი მიწოდების ხარჯი შეიძლება დაგეკისროს.

ეს ზოგადი წესია და არ არის იურიდიული კონსულტაცია. დავისას მოქმედებს საქართველოს მომხმარებელთა დაცვის კანონმდებლობა. დაგვიკავშირდი: retrobit.support@gmail.com`;
    }
    if (Object.keys($set).length) {
      await SiteSettings.updateOne({ _id: settings._id }, { $set });
    }
  }

  const geoReviews = [
    {
      name: "გიორგი მ.",
      text: "3DS შევუკვეთე. მეორე დღეს მოვიდა, დამტენით. ჩავრთე და პრობლემა არ ყოფილა.",
      stars: 5,
      verified: true,
      order: 1,
    },
    {
      name: "ნინო კ.",
      text: "PS2 ავიღე მეორადი. გარეგნულად და ხმით კარგია. იგივე მაღაზიიდან PS3-საც ვუყურებ.",
      stars: 5,
      verified: true,
      order: 2,
    },
    {
      name: "დათო წ.",
      text: "N64 და ერთი თამაში ერთად მოვიდა. სწრაფად ჩავრთე. სურათი პიქსელურია — ეს ამ კონსოლის სტილია.",
      stars: 4,
      verified: true,
      order: 3,
    },
    {
      name: "ანა ს.",
      text: "3DS XL-ით კმაყოფილი ვარ. მიწოდება სწრაფი იყო, კონსოლი სუფთაა.",
      stars: 5,
      verified: true,
      order: 4,
    },
  ];
  for (const review of geoReviews) {
    await Review.findOneAndUpdate({ name: review.name }, review, {
      upsert: true,
    });
  }

  if ((await Faq.countDocuments()) === 0) {
    await Faq.insertMany([
      {
        question: "რატომ უნდა ვიყიდო RetroBit-ში?",
        answer:
          "ყველა კონსოლი და თამაში გადის ტექნიკურ შემოწმებას. გეძლევა 1 წლიანი გარანტია და უფასო მიწოდება შესაბამის შეკვეთებზე.",
        order: 1,
      },
      {
        question: "ამ კოლექციაში პროდუქტები ორიგინალია თუ მესამე მხარის?",
        answer:
          "ძირითადი ასორტიმენტი ორიგინალია. თუ პროდუქტი თავსებადი/მესამე მხარისაა, ეს აღწერაში ცალკე იწერება.",
        order: 2,
      },
      {
        question: "როგორ ავირჩიო სწორი პროდუქტი ჩემი სეთაპისთვის?",
        answer:
          "გამოიყენე ფილტრი პლატფორმისა და ჟანრის მიხედვით ან მოგვწერე ჩატში — გუნდი დაგეხმარება.",
        order: 3,
      },
      {
        question: "შემიძლია უფასო მიწოდებისთვის საკმარისი თანხის შეგროვება?",
        answer:
          "დიახ. ზედა ზოლში ჩანს მიმდინარე აქცია. დეტალები ადმინ პანელიდან იცვლება.",
        order: 4,
      },
      {
        question: "რა გადახდის მეთოდები მაქვს?",
        answer:
          "ბარათით გადახდა, ნაწილ-ნაწილ გადახდა და სხვა მეთოდები ხელმისაწვდომია შეკვეთის გვერდზე.",
        order: 5,
      },
      {
        question: "აქვს პროდუქტს გარანტია და შემიძლია დამატებითი დაცვა?",
        answer:
          "ყველა კონსოლზე მოქმედებს 1-წლიანი გარანტია. დამატებითი დაცვა შეგიძლია ადმინის მიერ დამატებულ პროდუქტად აირჩიო.",
        order: 6,
      },
      {
        question: "რა მოხდება, თუ შეძენით არ დავკმაყოფილდები?",
        answer:
          "დისტანციური ყიდვისას 14 დღეში შეგიძლია დაბრუნება, თუ ნივთი არ გამოგიყენებია და კომპლექტი სრულია. გახსნილი ან გამოყენებული ნივთი სრულ თანხას არ აბრუნებს. სრული წესები: /returns",
        order: 7,
      },
    ]);
  }

  await Faq.updateOne(
    {
      question: "რა მოხდება, თუ შეძენით არ დავკმაყოფილდები?",
      answer: /გვაქვს დაბრუნების პოლიტიკა/,
    },
    {
      $set: {
        answer:
          "დისტანციური ყიდვისას 14 დღეში შეგიძლია დაბრუნება, თუ ნივთი არ გამოგიყენებია და კომპლექტი სრულია. გახსნილი ან გამოყენებული ნივთი სრულ თანხას არ აბრუნებს. სრული წესები: /returns",
      },
    },
  );

  if ((await ChatQuickReply.countDocuments()) === 0) {
    await ChatQuickReply.insertMany([
      {
        title: "ჩემი შეკვეთის თვალყური",
        description: "სად არის ჩემი ამანათი?",
        icon: "📦",
        reply:
          "შეკვეთის სტატუსის სანახავად გახსენი წარმატებული შეკვეთის გვერდი ან მოგვწერე შეკვეთის ID.",
        order: 1,
      },
      {
        title: "მომძებნე თამაში ან კონსოლი",
        description: "მითხარი რას ეძებ",
        icon: "🎮",
        reply:
          "დაწერე კონსოლის ან თამაშის სახელი. შეგიძლია Nintendo, PlayStation, Xbox ან Sega კატეგორიებშიც ნახო.",
        order: 2,
      },
      {
        title: "დაბრუნება და გარანტია",
        description: "რაღაც ისე არ არის...",
        icon: "↩️",
        reply:
          "გარანტია პროდუქტის გვერდზეა მითითებული. დაბრუნების წესები: retrobit.ge/returns — გახსნილი/გამოყენებული ნივთი სრულ თანხას არ აბრუნებს. მოგვწერე შეკვეთის ID.",
        order: 3,
      },
      {
        title: "ტრეიდ-ინი და ლოიალობა",
        description: "თამაშები თაროზე გროვდება?",
        icon: "🎁",
        reply:
          "ძველი კონსოლის ან თამაშების გაყიდვა შეგიძლია „გაყიდე შენი თამაშები“ სექციიდან. დეტალებს ადმინი განაახლებს.",
        order: 4,
      },
    ]);
  }

  await ChatQuickReply.updateOne(
    {
      title: "დაბრუნება და გარანტია",
      reply: /დაბრუნებისთვის მოგვწერე შეკვეთის ID/,
    },
    {
      $set: {
        reply:
          "გარანტია პროდუქტის გვერდზეა მითითებული. დაბრუნების წესები: retrobit.ge/returns — გახსნილი/გამოყენებული ნივთი სრულ თანხას არ აბრუნებს. მოგვწერე შეკვეთის ID.",
      },
    },
  );

  await ensurePlatformCatalog();
  // Categories before page-media: older PageMedia $in queries can throw under
  // sanitizeFilter; header/admin still need Category docs on boot.
  await ensureCategories();
  await ensureHeaderNavItems();
  await ensureBrandLogos();
  await ensureArcadeGames();
  try {
    await ensurePageMedia();
  } catch (err) {
    console.error("ensurePageMedia:", err);
  }
  try {
    await backfillProductCategoryIds();
  } catch (err) {
    console.error("backfillProductCategoryIds:", err);
  }

  if ((await CollectionPage.countDocuments()) === 0) {
    await CollectionPage.insertMany([
      {
        brand: "nintendo",
        title: "Nintendo",
        subtitle: "კონსოლები და თამაშები",
        bannerColor: "#c41e3a",
        description:
          "Nintendo-ს ლეგენდარული კონსოლები NES-იდან Switch-მდე. აღდგენილი ტექნიკა, ორიგინალი თამაშები და 1 წლიანი გარანტია.",
      },
      {
        brand: "playstation",
        title: "PlayStation",
        subtitle: "Sony-ს კულტური კონსოლები",
        bannerColor: "#003791",
        description:
          "PS1-იდან PS5-მდე, PSP და Vita. განახლებული კონსოლები და პორტატული სისტემები მზადაა ახალი თავგადასავლებისთვის.",
      },
      {
        brand: "xbox",
        title: "Xbox",
        subtitle: "Microsoft-ის კონსოლები",
        bannerColor: "#107c10",
        description:
          "Xbox Classic, Xbox 360, Xbox One, Series S და Series X — შემოწმებული კონსოლები და თამაშები.",
      },
      {
        brand: "sega",
        title: "Sega",
        subtitle: "Genesis და სხვა კლასიკა",
        bannerColor: "#1b365d",
        description:
          "Sega-ს კლასიკური კონსოლები და თამაშები ნოსტალგიის მოყვარულებისთვის.",
      },
    ]);
  }
}

let platformCatalogReady = false;

export async function ensurePlatformCatalog() {
  if (platformCatalogReady) return;

  const wiiuCards = await PlatformCard.find({ slug: "wiiu" });
  for (const doc of wiiuCards) {
    const existing = await PlatformCard.findOne({
      brand: doc.brand,
      slug: "wii-u",
    });
    if (existing) {
      await PlatformCard.deleteOne({ _id: doc._id });
    } else {
      doc.slug = "wii-u";
      await doc.save();
    }
  }

  const all = await PlatformCard.find().sort({ _id: 1 });
  const seen = new Set<string>();
  for (const doc of all) {
    const key = `${String(doc.brand).toLowerCase()}::${String(doc.slug).toLowerCase()}`;
    if (seen.has(key)) {
      await PlatformCard.deleteOne({ _id: doc._id });
    } else {
      seen.add(key);
    }
  }

  for (const card of PLATFORM_SEED) {
    const existing = await PlatformCard.findOne({
      brand: card.brand,
      slug: card.slug,
    });
    if (!existing) {
      await PlatformCard.create(card);
      continue;
    }
    const $set: Record<string, unknown> = {};
    if (isGenericBrandLogo(existing.imageUrl) && card.imageUrl) {
      $set.imageUrl = card.imageUrl;
    }
    // Keep strip/nav in seed order (Classic → 360 → One → Series…).
    if (typeof card.order === "number" && existing.order !== card.order) {
      $set.order = card.order;
    }
    // Original Xbox → Xbox Classic rename (same slug `xbox`); do not clobber
    // unrelated admin renames on other platforms.
    const prevName = String(existing.name || "").trim().toLowerCase();
    if (
      card.slug === "xbox" &&
      card.brand === "xbox" &&
      (prevName === "original xbox" || prevName === "xbox" || !prevName)
    ) {
      $set.name = card.name;
    }
    if (Object.keys($set).length) {
      await PlatformCard.updateOne({ _id: existing._id }, { $set });
    }
  }

  platformCatalogReady = true;
}

let pageMediaReady = false;

export async function ensurePageMedia() {
  if (pageMediaReady) return;

  await PageMedia.deleteMany({ key: { $in: HOME_PAGE_MEDIA_KEYS } });

  for (const item of PAGE_MEDIA_SEED) {
    const existing = await PageMedia.findOne({ key: item.key });
    if (!existing) {
      await PageMedia.create({
        key: item.key,
        title: item.title,
        imageUrl: item.imageUrl,
        order: item.order,
      });
      continue;
    }
    const $set: Record<string, unknown> = { title: item.title, order: item.order };
    if (!String(existing.imageUrl || "").trim()) {
      $set.imageUrl = item.imageUrl;
    }
    await PageMedia.updateOne({ _id: existing._id }, { $set });
  }

  pageMediaReady = true;
}

let brandLogosReady = false;

export async function ensureBrandLogos() {
  if (brandLogosReady) return;

  for (const item of BRAND_SEED) {
    const existing = await Brand.findOne({ slug: item.slug });
    if (!existing) {
      await Brand.create(item);
      continue;
    }
    const $set: Record<string, unknown> = { name: item.name, order: item.order };
    const current = String(existing.imageUrl || "").trim();
    if (!current) $set.imageUrl = item.imageUrl;
    await Brand.updateOne({ _id: existing._id }, { $set });
  }

  brandLogosReady = true;
}

let arcadeGamesReady = false;

export async function ensureArcadeGames() {
  if (arcadeGamesReady) return;

  for (const item of ARCADE_GAME_SEED) {
    const existing = await ArcadeGame.findOne({ slug: item.slug });
    if (!existing) {
      await ArcadeGame.create({ ...item });
      continue;
    }
    const $set: Record<string, unknown> = {};
    if (!String(existing.coverUrl || "").trim() && item.coverUrl) {
      $set.coverUrl = item.coverUrl;
    }
    if (!String(existing.playUrl || "").trim() && item.playUrl) {
      $set.playUrl = item.playUrl;
    }
    if (!String(existing.description || "").trim() && item.description) {
      $set.description = item.description;
    }
    if (!String(existing.descriptionEn || "").trim() && item.descriptionEn) {
      $set.descriptionEn = item.descriptionEn;
    }
    if (Object.keys($set).length) {
      await ArcadeGame.updateOne({ _id: existing._id }, { $set });
    }
  }

  arcadeGamesReady = true;
}

let categoriesReady = false;

export async function ensureCategories() {
  if (categoriesReady) return;

  for (const item of CATEGORY_SEED) {
    const existing = await Category.findOne({ slug: item.slug });
    if (!existing) {
      await Category.create(item);
      continue;
    }
    const $set: Record<string, unknown> = {
      name: item.name,
      nameEn: item.nameEn,
      order: item.order,
      showInHeader: item.showInHeader,
    };
    if (item.isGift != null) $set.isGift = item.isGift;
    await Category.updateOne({ _id: existing._id }, { $set });
  }

  categoriesReady = true;
}

let headerNavReady = false;

/** Insert missing header nav rows; do not overwrite admin edits. */
export async function ensureHeaderNavItems() {
  if (headerNavReady) return;

  for (const item of HEADER_NAV_SEED) {
    const existing = await HeaderNavItem.findOne({ key: item.key });
    if (existing) continue;
    await HeaderNavItem.create(item);
  }

  headerNavReady = true;
}

function hasGiftTag(tags: unknown) {
  if (!Array.isArray(tags)) return false;
  return tags.some((tag) => {
    const t = String(tag || "")
      .trim()
      .toLowerCase();
    return t === "საჩუქარი" || t === "gift";
  });
}

function categoryKey(value?: string) {
  return String(value || "")
    .trim()
    .toLowerCase();
}

/** Map legacy product.category / kind / gift tags → categoryIds (once). */
export async function backfillProductCategoryIds() {
  await ensureCategories();
  const categories = await Category.find().lean();
  if (!categories.length) return;

  const bySlug = new Map(
    categories.map((c) => [categoryKey(c.slug), c] as const),
  );
  const byName = new Map(
    categories.map((c) => [categoryKey(c.name), c] as const),
  );
  const byNameEn = new Map(
    categories.map((c) => [categoryKey(c.nameEn), c] as const),
  );

  const resolve = (raw: string) => {
    const key = categoryKey(raw);
    return bySlug.get(key) || byName.get(key) || byNameEn.get(key) || null;
  };

  const games = bySlug.get("games");
  const accessories = bySlug.get("accessories");
  const gifts =
    categories.find((c) => isGiftCategory(c)) || bySlug.get("gifts") || null;

  // Avoid $size/$in under mongoose sanitizeFilter — scan lean and filter in JS.
  const products = await Product.find()
    .select("_id category kind tags categoryIds isHeroBanner")
    .lean();

  for (const product of products) {
    if (product.isHeroBanner) continue;
    if (String(product.category || "").startsWith("banner")) continue;
    const existing = Array.isArray(product.categoryIds)
      ? product.categoryIds
      : [];
    if (existing.length) continue;

    const ids = new Set<string>();
    const brandCat = resolve(String(product.category || ""));
    if (brandCat) ids.add(String(brandCat._id));

    const kind = parseKind(product.kind);
    if (kind === "game" && games) ids.add(String(games._id));
    if (kind === "accessory" && accessories) ids.add(String(accessories._id));
    if (hasGiftTag(product.tags) && gifts) ids.add(String(gifts._id));

    if (!ids.size) continue;
    await Product.updateOne(
      { _id: product._id },
      { $set: { categoryIds: [...ids] } },
    );
  }
}
