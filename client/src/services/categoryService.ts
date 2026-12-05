import API from "./api";
import type { ICategory } from "../types";

const CATEGORY_STORE = "rb-categories-v1";

function readStore(): ICategory[] | null {
  try {
    const raw = sessionStorage.getItem(CATEGORY_STORE);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function writeStore(list: ICategory[]) {
  try {
    sessionStorage.setItem(CATEGORY_STORE, JSON.stringify(list));
  } catch {
    /* quota */
  }
}

let cache: ICategory[] | null = readStore();
let inflight: Promise<ICategory[]> | null = null;

export function peekCategories(): ICategory[] | null {
  return cache;
}

export function invalidateCategories() {
  cache = null;
  inflight = null;
  try {
    sessionStorage.removeItem(CATEGORY_STORE);
  } catch {
    /* ignore */
  }
}

export async function getCategories(): Promise<ICategory[]> {
  if (cache) return cache;
  if (inflight) return inflight;
  inflight = API.get("/categories")
    .then((response) => {
      cache = Array.isArray(response.data) ? response.data : [];
      writeStore(cache!);
      return cache!;
    })
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

export async function createCategory(
  data: Partial<ICategory>,
): Promise<ICategory> {
  const result = (await API.post("/categories", data)).data as ICategory;
  invalidateCategories();
  return result;
}

export async function updateCategory(
  id: string,
  data: Partial<ICategory>,
): Promise<ICategory> {
  const result = (await API.put(`/categories/${id}`, data)).data as ICategory;
  invalidateCategories();
  return result;
}

export async function deleteCategory(id: string): Promise<void> {
  await API.delete(`/categories/${id}`);
  invalidateCategories();
}
