import { Schema, model, Document } from "mongoose";

export interface ICategory extends Document {
  name: string;
  nameEn: string;
  slug: string;
  order: number;
  showInHeader: boolean;
  isGift?: boolean;
}

const CategorySchema = new Schema<ICategory>(
  {
    name: { type: String, required: true, trim: true },
    nameEn: { type: String, default: "", trim: true },
    slug: { type: String, required: true, unique: true, index: true, trim: true },
    order: { type: Number, default: 0 },
    showInHeader: { type: Boolean, default: true },
    isGift: { type: Boolean, default: false },
  },
  { timestamps: true },
);

export default model<ICategory>("Category", CategorySchema);
