export interface IProductColor {
  name: string;
  hex: string;
  imageUrl?: string;
  stock?: number;
  price?: number | null;
  discount?: number | null;
}

export interface IProduct {
  _id: string;
  title: string;
  description: string;
  price: number;
  discount?: number; // 🟢 ფასდაკლების პროცენტი
  imageUrl?: string;
  images?: string[];
  /** Canonical https://www.youtube.com/watch?v={ID}; empty when unset. */
  youtubeUrl?: string;
  /** Unified selectable color variants (swatch + stock + optional image/price). */
  colors?: IProductColor[];
  /** Legacy single-color label when `colors` is empty; mirrored from colors[0] on save. */
  colorName?: string;
  colorHex?: string;
  category: string;
  /** Dynamic categories (multi). Legacy category / kind / tags still filter. */
  categoryIds?: string[];
  stock: number;
  isHeroBanner?: boolean; // 🟢 მთავარი ბანერი
  platform?: string;
  platforms?: string[];
  genre?: string;
  tags?: string[];
  condition?: "new" | "used" | "refurbished" | "";
  kind?: "console" | "game" | "accessory" | "other" | "";
  isBestSeller?: boolean;
  /** ISO date when stock hit 0; null/absent when in stock. */
  soldAt?: string | null;
  updatedAt?: string;
}

export interface ICategory {
  _id: string;
  name: string;
  nameEn?: string;
  slug: string;
  order: number;
  showInHeader: boolean;
  isGift?: boolean;
}

export interface IHeaderNavChild {
  name: string;
  slug: string;
}

/** Admin-managed top category strip (ყველა … გაყიდე კონსოლი). */
export interface IHeaderNavItem {
  _id: string;
  key: string;
  labelKa: string;
  labelEn?: string;
  href: string;
  order: number;
  visible: boolean;
  flyoutBrand?: string;
  children?: IHeaderNavChild[];
  linkClass?: string;
}

export interface IReview {
  _id: string;
  name: string;
  text: string;
  stars: number;
  avatarUrl?: string;
  productImageUrl?: string;
  verified: boolean;
  order: number;
  collectionSlug?: string;
}

export interface IFaq {
  _id: string;
  question: string;
  answer: string;
  order: number;
  collectionSlug?: string;
}

export interface IChatQuickReply {
  _id: string;
  title: string;
  description: string;
  icon: string;
  reply: string;
  order: number;
}

export interface IPlatformCard {
  _id: string;
  brand: string;
  name: string;
  slug: string;
  imageUrl: string;
  year?: string;
  order: number;
}

export interface ICollectionPage {
  _id: string;
  brand: string;
  title: string;
  subtitle?: string;
  description: string;
  bannerColor: string;
}

export interface IBrand {
  _id: string;
  name: string;
  slug: string;
  imageUrl: string;
  order: number;
}

export interface IPageMedia {
  _id: string;
  key: string;
  title: string;
  imageUrl: string;
  order: number;
}

export interface ISiteSettings {
  _id?: string;
  chatGreeting: string;
  chatSubtitle: string;
  newsletterTitle?: string;
  newsletterButton?: string;
  footerPhone: string;
  footerEmail: string;
  footerHours: string;
  footerAddress: string;
  socialInstagram?: string;
  socialFacebook?: string;
  socialTiktok?: string;
  socialYoutube?: string;
  socialX?: string;
  extraSocials?: { label?: string; url?: string }[];
  returnsPolicy?: string;
}

export interface IChatMessage {
  _id: string;
  visitorName?: string;
  email?: string;
  message: string;
  reply?: string;
  createdAt: string;
}

export interface INewsletterSubscriber {
  _id: string;
  email: string;
  createdAt: string;
}

export interface IArcadeGame {
  _id: string;
  slug: string;
  title: string;
  platform: string;
  description: string;
  descriptionEn?: string;
  coverUrl?: string;
  playUrl?: string;
  author?: string;
  sourceUrl?: string;
  license?: string;
  hint?: string;
  poster?: string;
  enabled: boolean;
  order: number;
}
