import API from "./api";

export type InvoiceLineItem = {
  name: string;
  quantity: number;
  unitPrice: number;
};

export type AdminInvoice = {
  _id: string;
  source: "manual" | "order";
  orderId?: string | null;
  invoiceNumber: string;
  customerName: string;
  phone?: string;
  email?: string;
  taxId?: string;
  lineItems: InvoiceLineItem[];
  shippingFee: number;
  itemsSubtotal: number;
  totalPrice: number;
  paymentStatus: "unpaid" | "pending" | "paid" | "failed";
  paymentMethod?: string;
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
  editable?: boolean;
};

export type InvoicePayload = {
  invoiceNumber?: string;
  customerName: string;
  phone?: string;
  email?: string;
  taxId?: string;
  lineItems: InvoiceLineItem[];
  shippingFee?: number;
  paymentStatus?: AdminInvoice["paymentStatus"];
  paymentMethod?: string;
  notes?: string;
  orderId?: string | null;
};

export async function listInvoices(): Promise<AdminInvoice[]> {
  return (await API.get("/invoices")).data;
}

export async function getInvoice(id: string): Promise<AdminInvoice> {
  return (await API.get(`/invoices/${encodeURIComponent(id)}`)).data;
}

export async function createInvoice(
  payload: InvoicePayload,
): Promise<AdminInvoice> {
  return (await API.post("/invoices", payload)).data;
}

export async function updateInvoice(
  id: string,
  payload: Partial<InvoicePayload>,
): Promise<AdminInvoice> {
  return (await API.put(`/invoices/${encodeURIComponent(id)}`, payload)).data;
}

export async function deleteInvoice(id: string): Promise<void> {
  await API.delete(`/invoices/${encodeURIComponent(id)}`);
}
