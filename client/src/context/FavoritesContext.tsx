import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { favoritesService } from "../services/favoritesService";

const STORAGE_KEY = "favorites";
const MAX_FAVORITES = 200;

interface FavoritesContextType {
  favoriteIds: string[];
  count: number;
  isFavorite: (productId: string) => boolean;
  toggleFavorite: (productId: string) => void;
  ready: boolean;
}

const FavoritesContext = createContext<FavoritesContextType | undefined>(
  undefined,
);

function readLocal(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const out: string[] = [];
    const seen = new Set<string>();
    for (const item of parsed) {
      const id = String(item || "").trim();
      if (!id || seen.has(id)) continue;
      seen.add(id);
      out.push(id);
      if (out.length >= MAX_FAVORITES) break;
    }
    return out;
  } catch {
    return [];
  }
}

function writeLocal(ids: string[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(ids));
  } catch {
    /* quota */
  }
}

function uniqueIds(lists: string[][]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const list of lists) {
    for (const raw of list) {
      const id = String(raw || "").trim();
      if (!id || seen.has(id)) continue;
      seen.add(id);
      out.push(id);
      if (out.length >= MAX_FAVORITES) return out;
    }
  }
  return out;
}

function hasToken() {
  return Boolean(localStorage.getItem("token"));
}

export function FavoritesProvider({ children }: { children: ReactNode }) {
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() => readLocal());
  const [ready, setReady] = useState(false);
  const syncing = useRef(false);

  const applyIds = useCallback((ids: string[]) => {
    const next = uniqueIds([ids]);
    setFavoriteIds(next);
    writeLocal(next);
    return next;
  }, []);

  const syncWithServer = useCallback(async () => {
    if (!hasToken() || syncing.current) {
      setReady(true);
      return;
    }
    syncing.current = true;
    try {
      const local = readLocal();
      const remote = await favoritesService.list();
      const merged = uniqueIds([remote, local]);
      const same =
        merged.length === remote.length &&
        merged.every((id, i) => id === remote[i]);
      if (!same) {
        const saved = await favoritesService.replace(merged);
        applyIds(saved);
      } else {
        applyIds(merged);
      }
    } catch {
      /* stay on local guest list when offline / 401 */
      applyIds(readLocal());
    } finally {
      syncing.current = false;
      setReady(true);
    }
  }, [applyIds]);

  useEffect(() => {
    void syncWithServer();
    const onAuth = () => {
      void syncWithServer();
    };
    window.addEventListener("rb-auth", onAuth);
    window.addEventListener("storage", onAuth);
    return () => {
      window.removeEventListener("rb-auth", onAuth);
      window.removeEventListener("storage", onAuth);
    };
  }, [syncWithServer]);

  const isFavorite = useCallback(
    (productId: string) => favoriteIds.includes(String(productId)),
    [favoriteIds],
  );

  const toggleFavorite = useCallback(
    (productId: string) => {
      const id = String(productId || "").trim();
      if (!id) return;

      const wasOn = favoriteIds.includes(id);
      const optimistic = wasOn
        ? favoriteIds.filter((row) => row !== id)
        : uniqueIds([[...favoriteIds, id]]);
      applyIds(optimistic);

      if (!hasToken()) return;

      void favoritesService
        .toggle(id)
        .then(({ favorites }) => applyIds(favorites))
        .catch(() => {
          /* rollback to previous optimistic if server rejects */
          applyIds(
            wasOn
              ? uniqueIds([[...optimistic, id]])
              : optimistic.filter((row) => row !== id),
          );
        });
    },
    [applyIds, favoriteIds],
  );

  const value = useMemo(
    () => ({
      favoriteIds,
      count: favoriteIds.length,
      isFavorite,
      toggleFavorite,
      ready,
    }),
    [favoriteIds, isFavorite, toggleFavorite, ready],
  );

  return (
    <FavoritesContext.Provider value={value}>
      {children}
    </FavoritesContext.Provider>
  );
}

export function useFavorites() {
  const context = useContext(FavoritesContext);
  if (!context) {
    throw new Error("useFavorites უნდა გამოიყენონ FavoritesProvider-ის შიგნით!");
  }
  return context;
}
