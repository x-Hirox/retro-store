import { Schema, model, Document } from "mongoose";

export type SellValuationConsole = {
  id: string;
  label: string;
  min: number;
  max: number;
  groupKey: string;
  order: number;
};

export type SellValuationFactor = {
  id: string;
  label: string;
  multiplier: number;
  order: number;
};

export interface ISellValuation extends Document {
  consoles: SellValuationConsole[];
  conditions: SellValuationFactor[];
  kits: SellValuationFactor[];
  creditBonus: number;
}

const ConsoleSchema = new Schema<SellValuationConsole>(
  {
    id: { type: String, required: true },
    label: { type: String, required: true },
    min: { type: Number, required: true },
    max: { type: Number, required: true },
    groupKey: { type: String, default: "" },
    order: { type: Number, default: 0 },
  },
  { _id: false },
);

const FactorSchema = new Schema<SellValuationFactor>(
  {
    id: { type: String, required: true },
    label: { type: String, required: true },
    multiplier: { type: Number, required: true },
    order: { type: Number, default: 0 },
  },
  { _id: false },
);

const SellValuationSchema = new Schema<ISellValuation>(
  {
    consoles: { type: [ConsoleSchema], default: [] },
    conditions: { type: [FactorSchema], default: [] },
    kits: { type: [FactorSchema], default: [] },
    creditBonus: { type: Number, default: 1.1 },
  },
  { timestamps: true },
);

export default model<ISellValuation>("SellValuation", SellValuationSchema);
