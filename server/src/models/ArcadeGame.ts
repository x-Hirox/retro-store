import { Schema, model, Document } from "mongoose";

export interface IArcadeGame extends Document {
  slug: string;
  title: string;
  platform: string;
  description: string;
  descriptionEn?: string;
  coverUrl: string;
  playUrl?: string;
  author?: string;
  sourceUrl?: string;
  license?: string;
  hint?: string;
  poster?: string;
  enabled: boolean;
  order: number;
}

const ArcadeGameSchema = new Schema<IArcadeGame>({
  slug: { type: String, required: true, unique: true, index: true },
  title: { type: String, required: true },
  platform: { type: String, required: true },
  description: { type: String, required: true, default: "" },
  descriptionEn: { type: String, default: "" },
  coverUrl: { type: String, default: "" },
  playUrl: { type: String, default: "" },
  author: { type: String, default: "" },
  sourceUrl: { type: String, default: "" },
  license: { type: String, default: "" },
  hint: { type: String, default: "" },
  poster: { type: String, default: "" },
  enabled: { type: Boolean, default: true },
  order: { type: Number, default: 0 },
});

export default model<IArcadeGame>("ArcadeGame", ArcadeGameSchema);
