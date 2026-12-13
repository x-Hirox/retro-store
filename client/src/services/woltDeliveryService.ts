import API from "./api";

export type WoltDeliveryQuote = {
  available: boolean;
  fee: number;
  currency: "GEL";
  etaMinutesMin: number;
  etaMinutesMax: number;
  etaLabelKa: string;
  reasonKa?: string;
  mock: boolean;
  mockMode?: boolean;
  quoteId: string;
  provider?: string;
};

export type DeliveryMethod = "standard" | "wolt";

/** Fetch Wolt Drive quote for checkout (server mock by default). */
export async function getWoltDeliveryQuote(input: {
  city?: string;
  address?: string;
  phone?: string;
  fullName?: string;
}): Promise<WoltDeliveryQuote> {
  const { data } = await API.get<WoltDeliveryQuote>("/delivery/wolt/quote", {
    params: {
      city: input.city || "",
      address: input.address || "",
      phone: input.phone || "",
      fullName: input.fullName || "",
    },
  });
  return data;
}
