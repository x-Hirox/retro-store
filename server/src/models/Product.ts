import { Schema, model, Document, Types } from "mongoose";

export interface IProductColor {
  name: string;
  hex: string;
  imageUrl?: string;
  stock?: number;
  price?: number | null;
  discount?: number | null;
}

export interface IProduct extends Document {
  title: string;
  description: string;
  price: number;
  discount?: number; // 🟢 ფასდაკლების პროცენტი
  category: string;
  /** Dynamic nav/catalog categories (multi). Legacy `category` / kind / tags still work. */
  categoryIds?: Types.ObjectId[];
  imageUrl: string;
  images?: string[];
  /** Canonical https://www.youtube.com/watch?v={ID}; empty when unset. */
  youtubeUrl?: string;
  colors?: IProductColor[];
  /** Optional label for this listing’s own color when `colors` is empty. */
  colorName?: string;
  colorHex?: string;
  stock: number;
  isHeroBanner?: boolean; // 🟢 მთავარი ბანერი
  platform?: string;
  platforms?: string[];
  genre?: string;
  tags?: string[];
  condition?: "new" | "used" | "refurbished";
  kind?: "console" | "game" | "accessory" | "other";
  isBestSeller?: boolean;
  /** Set when total stock hits 0; cleared when restocked. Sort key for sold section. */
  soldAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const ProductSchema = new Schema<IProduct>({
  title: { type: String, required: true },
  description: { type: String, required: true },
  price: { type: Number, required: true },
  discount: { type: Number, default: 0 },
  category: { type: String, required: true },
  categoryIds: {
    type: [{ type: Schema.Types.ObjectId, ref: "Category" }],
    default: [],
  },
  imageUrl: { type: String, required: true },
  images: { type: [String], default: [] },
  youtubeUrl: { type: String, default: "" },
  colors: {
    type: [
      new Schema(
        {
          name: { type: String, required: true },
          hex: { type: String, default: "#111111" },
          imageUrl: { type: String, default: "" },
          stock: { type: Number, default: 0, min: 0 },
          price: { type: Number, default: null },
          discount: { type: Number, default: null },
        },
        { _id: false },
      ),
    ],
    default: [],
  },
  colorName: { type: String, default: "" },
  colorHex: { type: String, default: "" },
  stock: { type: Number, required: true, default: 1 },
  isHeroBanner: { type: Boolean, default: false },
  platform: { type: String, default: "" },
  platforms: { type: [String], default: [] },
  genre: { type: String, default: "" },
  tags: { type: [String], default: [] },
  condition: { type: String, default: "" },
  kind: { type: String, default: "" },
  isBestSeller: { type: Boolean, default: false },
  soldAt: { type: Date, default: null },
}, { timestamps: true });

function withPlatforms(ret: { platform?: string; platforms?: string[] }) {
  if (!Array.isArray(ret.platforms) || ret.platforms.length === 0) {
    ret.platforms = String(ret.platform || "").trim()
      ? [String(ret.platform).trim()]
      : [];
  }
  if (!ret.platform && ret.platforms[0]) ret.platform = ret.platforms[0];
  return ret;
}

ProductSchema.set("toJSON", {
  transform(_doc, ret) {
    return withPlatforms(ret as { platform?: string; platforms?: string[] });
  },
});
ProductSchema.set("toObject", {
  transform(_doc, ret) {
    return withPlatforms(ret as { platform?: string; platforms?: string[] });
  },
});

export default model<IProduct>("Product", ProductSchema);
