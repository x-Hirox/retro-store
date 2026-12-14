import mongoose, { Schema, model, Document } from "mongoose";

export interface IInvoiceLineItem {
  name: string;
  quantity: number;
  unitPrice: number;
}

export interface IInvoice extends Document {
  invoiceNumber: string;
  source: "manual" | "order";
  order?: mongoose.Types.ObjectId | null;
  customerName: string;
  phone?: string;
  email?: string;
  /** Personal ID (ფიზიკური პირი) or company tax ID (საიდენტიფიკაციო კოდი). */
  taxId?: string;
  lineItems: IInvoiceLineItem[];
  shippingFee: number;
  itemsSubtotal: number;
  totalPrice: number;
  paymentStatus: "unpaid" | "pending" | "paid" | "failed";
  paymentMethod?: string;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const InvoiceLineSchema = new Schema<IInvoiceLineItem>(
  {
    name: { type: String, required: true, trim: true, maxlength: 300 },
    quantity: { type: Number, required: true, min: 1, default: 1 },
    unitPrice: { type: Number, required: true, min: 0, default: 0 },
  },
  { _id: false },
);

const InvoiceSchema = new Schema<IInvoice>(
  {
    invoiceNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      maxlength: 40,
    },
    source: {
      type: String,
      enum: ["manual", "order"],
      default: "manual",
    },
    order: {
      type: Schema.Types.ObjectId,
      ref: "Order",
      default: null,
    },
    customerName: { type: String, required: true, trim: true, maxlength: 200 },
    phone: { type: String, default: "", maxlength: 40 },
    email: { type: String, default: "", maxlength: 200 },
    taxId: { type: String, default: "", maxlength: 40 },
    lineItems: { type: [InvoiceLineSchema], default: [] },
    shippingFee: { type: Number, default: 0, min: 0 },
    itemsSubtotal: { type: Number, default: 0, min: 0 },
    totalPrice: { type: Number, default: 0, min: 0 },
    paymentStatus: {
      type: String,
      enum: ["unpaid", "pending", "paid", "failed"],
      default: "unpaid",
    },
    paymentMethod: { type: String, default: "", maxlength: 40 },
    notes: { type: String, default: "", maxlength: 4000 },
  },
  { timestamps: true },
);

InvoiceSchema.index({ order: 1 }, { sparse: true });
InvoiceSchema.index({ createdAt: -1 });

export default model<IInvoice>("Invoice", InvoiceSchema);
