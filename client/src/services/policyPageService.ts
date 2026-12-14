import API from "./api";

export type PolicyPageSummary = {
  _id?: string;
  slug: string;
  title: string;
  updatedAt?: string | null;
  createdAt?: string | null;
};

export type PolicyPage = PolicyPageSummary & {
  content: string;
};

export async function listPolicyPages(): Promise<PolicyPageSummary[]> {
  return (await API.get("/policy-pages")).data;
}

export async function getPolicyPage(slug: string): Promise<PolicyPage> {
  return (await API.get(`/policy-pages/${encodeURIComponent(slug)}`)).data;
}

export async function savePolicyPage(
  slug: string,
  payload: { title: string; content: string },
): Promise<PolicyPage> {
  return (await API.put(`/policy-pages/${encodeURIComponent(slug)}`, payload))
    .data;
}

export async function createPolicyPage(payload: {
  slug: string;
  title: string;
  content: string;
}): Promise<PolicyPage> {
  return (await API.post("/policy-pages", payload)).data;
}

export async function deletePolicyPage(slug: string): Promise<void> {
  await API.delete(`/policy-pages/${encodeURIComponent(slug)}`);
}
