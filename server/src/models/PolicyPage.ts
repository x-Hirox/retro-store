import { Schema, model, Document } from "mongoose";

export interface IPolicyPage extends Document {
  slug: string;
  title: string;
  content: string;
  createdAt: Date;
  updatedAt: Date;
}

const PolicyPageSchema = new Schema<IPolicyPage>(
  {
    slug: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      maxlength: 80,
    },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    content: { type: String, default: "", maxlength: 100_000 },
  },
  { timestamps: true },
);

export default model<IPolicyPage>("PolicyPage", PolicyPageSchema);
