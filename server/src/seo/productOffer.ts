import { productKeywords } from "../utils/tags.js";
import { platformsLabel } from "../utils/productPlatforms.js";
import { productCondition } from "./productCondition.js";
import { absUrl, sitePath } from "./config.js";
import { breadcrumbGraph, jsonLdGraph } from "./html.js";
import {
  merchantReturnPolicy,
  offerShippingDetails,
  productBrand,
  productSeller,
} from "./offerCommerce.js";
import { productPath } from "./productUrl.js";

export type LeanProduct = {
  _id: unknown;
  title: string;
  description?: string;
  price?: number;
  discount?: number;
  category?: string;
  imageUrl?: string;
  images?: string[];
  colors?: {
    name?: string;
    hex?: string;
    imageUrl?: string;
    stock?: number;
    price?: number | null;
    discount?: number | null;
  }[];
  stock?: number;
  platform?: string;
  platforms?: string[];
  genre?: string;
  tags?: string[];
  condition?: string;
};

function colorsOf(product: LeanProduct) {
  return (product.colors || []).filter((item) =>
    String(item?.name || "").trim(),
  );
}

function colorStock(item?: { stock?: number }) {
  return Math.max(0, Math.floor(Number(item?.stock) || 0));
}

export function totalStock(product: LeanProduct) {
  const colors = colorsOf(product);
  if (colors.length > 0) {
    return colors.reduce((sum, item) => sum + colorStock(item), 0);
  }
  return Math.max(0, Math.floor(Number(product.stock) || 0));
}

type LeanColor = NonNullable<LeanProduct["colors"]>[number];

function variantPrice(product: LeanProduct, color?: LeanColor) {
  const n = Number(color?.price);
  if (Number.isFinite(n) && n > 0) return n;
  return Number(product.price) || 0;
}

function variantDiscount(product: LeanProduct, color?: LeanColor) {
  if (color && color.discount != null && Number.isFinite(Number(color.discount))) {
    return Math.min(90, Math.max(0, Number(color.discount)));
  }
  return Math.min(90, Math.max(0, Number(product.discount) || 0));
}

function saleOf(original: number, discount: number) {
  const final = discount > 0 ? original * (1 - discount / 100) : original;
  return Number(final.toFixed(2));
}

export function saleRange(product: LeanProduct) {
  const colors = colorsOf(product);
  if (colors.length === 0) {
    const final = saleOf(Number(product.price) || 0, Number(product.discount) || 0);
    return { min: final, max: final };
  }
  const finals = colors.map((item) =>
    saleOf(variantPrice(product, item), variantDiscount(product, item)),
  );
  return { min: Math.min(...finals), max: Math.max(...finals) };
}

export function productPhotos(product: LeanProduct) {
  const colors = colorsOf(product);
  const urls = [
    product.imageUrl,
    ...(product.images || []),
    ...colors.map((item) => item.imageUrl),
  ];
  const unique: string[] = [];
  for (const url of urls) {
    const clean = String(url || "").trim();
    if (clean && !unique.includes(clean)) unique.push(clean);
  }
  return unique;
}

export function isNewProduct(product: {
  condition?: string;
  title?: string;
  description?: string;
  tags?: string[];
}) {
  return productCondition(product) === "new";
}

function modelLabel(product: { title?: string }) {
  return String(product.title || "პროდუქტი").replace(/\s+/g, " ").trim();
}

function categoryLabel(product: { category?: string }) {
  return String(product.category || "").replace(/\s+/g, " ").trim();
}

export function productSeoTitle(
  product: { title?: string; category?: string },
  _price?: number,
) {
  const model = modelLabel(product);
  const category = categoryLabel(product);
  return category
    ? `${model} — ${category} | RetroBit`
    : `${model} | RetroBit`;
}

export function productSeoDescription(
  product: {
    title?: string;
    description?: string;
    category?: string;
    platform?: string;
    platforms?: string[];
  },
  price: number,
) {
  const gel = Math.round(Number(price) || 0);
  const model = modelLabel(product);
  const category = categoryLabel(product);
  const platform = platformsLabel(product).replace(/, /g, " / ").trim();
  const detail = String(product.description || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 160);
  const bits = [
    model,
    category ? `კატეგორია: ${category}` : "",
    platform && platform !== category ? `მოდელი/პლატფორმა: ${platform}` : "",
    detail,
    `ფასი ${gel} GEL`,
    "ყიდვა RetroBit-ზე, თბილისი",
  ].filter(Boolean);
  return bits.join(". ").replace(/\.\s*\./g, ".").slice(0, 320);
}

function itemCondition(product: LeanProduct) {
  const value = productCondition(product);
  if (value === "new") return "https://schema.org/NewCondition";
  if (value === "refurbished") return "https://schema.org/RefurbishedCondition";
  return "https://schema.org/UsedCondition";
}

function productOffers(product: LeanProduct, url: string) {
  const inStock = totalStock(product) > 0;
  const availability = inStock
    ? "https://schema.org/InStock"
    : "https://schema.org/OutOfStock";
  const range = saleRange(product);
  const base = {
    priceCurrency: "GEL",
    availability,
    itemCondition: itemCondition(product),
    seller: productSeller(),
    url,
    shippingDetails: offerShippingDetails(),
    hasMerchantReturnPolicy: merchantReturnPolicy(),
  };
  if (range.min !== range.max) {
    return {
      "@type": "AggregateOffer",
      ...base,
      lowPrice: range.min.toFixed(2),
      highPrice: range.max.toFixed(2),
      offerCount: Math.max(1, colorsOf(product).length),
    };
  }
  return {
    "@type": "Offer",
    ...base,
    price: range.min.toFixed(2),
  };
}

export function productCrawlerPayload(product: LeanProduct, sameAs: string[]) {
  const path = productPath(product);
  const url = sitePath(path);
  const range = saleRange(product);
  const description = productSeoDescription(product, range.min);
  const photos = productPhotos(product);
  const inStock = totalStock(product) > 0;
  const name = modelLabel(product);
  const jsonLd = jsonLdGraph(
    [
      breadcrumbGraph([
        { name: "მთავარი", path: "/" },
        {
          name: product.category || "კატეგორია",
          path: `/category/${encodeURIComponent(product.category || "Nintendo")}`,
        },
        { name, path },
      ]),
      {
        "@type": "Product",
        "@id": `${url}#product`,
        name,
        description,
        url,
        sku: String(product._id),
        image: (photos.length ? photos : [product.imageUrl || ""]).map((src) =>
          absUrl(src),
        ),
        brand: productBrand(),
        category: product.category,
        itemCondition: itemCondition(product),
        keywords: productKeywords(product),
        offers: productOffers(product, url),
      },
    ],
    sameAs,
  );
  return {
    path,
    url,
    description,
    title: productSeoTitle(product, range.min),
    keywords: productKeywords(product),
    photos,
    price: range.min,
    inStock,
    jsonLd,
  };
}
