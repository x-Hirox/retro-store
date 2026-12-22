import { Schema, model, Document } from "mongoose";

export type ShippingZone =
  | "tbilisi"
  | "periphery"
  | "cities"
  | "regions"
  | "highland";

export type ShippingZoneRate = {
  fee: number;
  label: string;
  eta: string;
};

export interface IShippingSettings extends Document {
  key: string;
  zones: Record<ShippingZone, ShippingZoneRate>;
  freeShippingEnabled: boolean;
  freeShippingThreshold: number | null;
}

const ZoneRateSchema = new Schema<ShippingZoneRate>(
  {
    fee: { type: Number, default: 15, min: 0 },
    label: { type: String, default: "" },
    eta: { type: String, default: "" },
  },
  { _id: false },
);

const ShippingSettingsSchema = new Schema<IShippingSettings>(
  {
    key: { type: String, default: "default", unique: true },
    zones: {
      tbilisi: { type: ZoneRateSchema, default: () => ({}) },
      periphery: { type: ZoneRateSchema, default: () => ({}) },
      cities: { type: ZoneRateSchema, default: () => ({}) },
      regions: { type: ZoneRateSchema, default: () => ({}) },
      highland: { type: ZoneRateSchema, default: () => ({}) },
    },
    freeShippingEnabled: { type: Boolean, default: false },
    freeShippingThreshold: { type: Number, default: null },
  },
  { timestamps: true },
);

export default model<IShippingSettings>(
  "ShippingSettings",
  ShippingSettingsSchema,
);
