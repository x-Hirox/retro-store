import type { IProduct } from "../types";
import { saleRange } from "../utils/pricing";
import {
  productColors,
  productPhotos,
  totalStock,
} from "../utils/productColors";
import { productCondition } from "../utils/productCondition";
import { platformsLabel } from "../utils/productPlatforms";
import { productKeywords } from "../utils/tags";
import {
  absUrl,
  breadcrumbGraph,
  canonicalUrl,
  jsonLdGraph,
} from "./site";
import {
  merchantReturnPolicy,
  offerShippingDetails,
  productBrand,
  productSeller,
} from "./offerCommerce";
import { productPath } from "./productUrl";
import { inferProductBrand } from "../utils/brandMatch";

export { parseProductParam, productPath, slugifyProductTitle } from "./productUrl";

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
  product: { title?: string; description?: string; category?: string; platform?: string; platforms?: string[] },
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

function itemCondition(product: IProduct) {
  const value = productCondition(product);
  if (value === "new") return "https://schema.org/NewCondition";
  if (value === "refurbished") return "https://schema.org/RefurbishedCondition";
  return "https://schema.org/UsedCondition";
}

function productOffers(product: IProduct, url: string) {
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
      offerCount: Math.max(1, productColors(product).length),
    };
  }
  return {
    "@type": "Offer",
    ...base,
    price: range.min.toFixed(2),
  };
}

export function productJsonLd(product: IProduct, extraSameAs: string[] = []) {
  const path = productPath(product);
  const url = canonicalUrl(path);
  const range = saleRange(product);
  const description = productSeoDescription(product, range.min);
  const photos = productPhotos(product);
  const name = modelLabel(product);
  return jsonLdGraph(
    [
      breadcrumbGraph([
        { name: "მთავარი", path: "/" },
        {
          name: inferProductBrand(product) || product.category || "კატეგორია",
          path: `/category/${encodeURIComponent(
            inferProductBrand(product) || product.category || "Nintendo",
          )}`,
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
    extraSameAs,
  );
}
