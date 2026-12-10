import API from "./api";
import type { IHeaderNavItem } from "../types";

const NAV_STORE = "rb-header-nav-v1";

function readStore(): IHeaderNavItem[] | null {
  try {
    const raw = sessionStorage.getItem(NAV_STORE);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function writeStore(list: IHeaderNavItem[]) {
  try {
    sessionStorage.setItem(NAV_STORE, JSON.stringify(list));
  } catch {
    /* quota */
  }
}

let cache: IHeaderNavItem[] | null = readStore();
let inflight: Promise<IHeaderNavItem[]> | null = null;

export function peekNavItems(): IHeaderNavItem[] | null {
  return cache;
}

export function invalidateNavItems() {
  cache = null;
  inflight = null;
  try {
    sessionStorage.removeItem(NAV_STORE);
  } catch {
    /* ignore */
  }
}

export async function getNavItems(): Promise<IHeaderNavItem[]> {
  if (cache) return cache;
  if (inflight) return inflight;
  inflight = API.get("/content/nav-items")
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

export async function createNavItem(
  data: Partial<IHeaderNavItem>,
): Promise<IHeaderNavItem> {
  const result = (await API.post("/content/nav-items", data))
    .data as IHeaderNavItem;
  invalidateNavItems();
  return result;
}

export async function updateNavItem(
  id: string,
  data: Partial<IHeaderNavItem>,
): Promise<IHeaderNavItem> {
  const result = (await API.put(`/content/nav-items/${id}`, data))
    .data as IHeaderNavItem;
  invalidateNavItems();
  return result;
}

export async function deleteNavItem(id: string): Promise<void> {
  await API.delete(`/content/nav-items/${id}`);
  invalidateNavItems();
}

export async function reorderNavItems(
  items: Array<{ id: string; order: number }>,
): Promise<IHeaderNavItem[]> {
  const result = (await API.put("/content/nav-items/reorder", { items }))
    .data as IHeaderNavItem[];
  invalidateNavItems();
  cache = Array.isArray(result) ? result : null;
  if (cache) writeStore(cache);
  return result;
}
