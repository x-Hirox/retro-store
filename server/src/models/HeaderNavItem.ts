import { Schema, model, Document } from "mongoose";

export interface IHeaderNavChild {
  name: string;
  slug: string;
}

export interface IHeaderNavItem extends Document {
  /** Stable id for React keys / brand flyout paths (e.g. Nintendo, sell). */
  key: string;
  labelKa: string;
  labelEn: string;
  href: string;
  order: number;
  visible: boolean;
  /**
   * When set, Header attaches platform-card flyout for this brand
   * unless `children` overrides.
   */
  flyoutBrand?: string;
  /** Optional explicit flyout platforms; empty → use platform cards when flyoutBrand set. */
  children?: IHeaderNavChild[];
  /** Extra CSS class (gifts-nav-link / sell-nav-link). */
  linkClass?: string;
}

const HeaderNavChildSchema = new Schema<IHeaderNavChild>(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, trim: true },
  },
  { _id: false },
);

const HeaderNavItemSchema = new Schema<IHeaderNavItem>(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      index: true,
      trim: true,
    },
    labelKa: { type: String, required: true, trim: true },
    labelEn: { type: String, default: "", trim: true },
    href: { type: String, required: true, trim: true },
    order: { type: Number, default: 0 },
    visible: { type: Boolean, default: true },
    flyoutBrand: { type: String, default: "", trim: true },
    children: { type: [HeaderNavChildSchema], default: [] },
    linkClass: { type: String, default: "", trim: true },
  },
  { timestamps: true },
);

export default model<IHeaderNavItem>("HeaderNavItem", HeaderNavItemSchema);
