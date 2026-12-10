import API from "./api";

export const favoritesService = {
  list: async () => {
    const response = await API.get("/auth/favorites");
    const favorites = Array.isArray(response.data?.favorites)
      ? response.data.favorites.map((id: unknown) => String(id))
      : [];
    return favorites as string[];
  },

  replace: async (favorites: string[]) => {
    const response = await API.put("/auth/favorites", { favorites });
    const next = Array.isArray(response.data?.favorites)
      ? response.data.favorites.map((id: unknown) => String(id))
      : favorites;
    return next as string[];
  },

  toggle: async (productId: string) => {
    const response = await API.post("/auth/favorites/toggle", { productId });
    const favorites = Array.isArray(response.data?.favorites)
      ? response.data.favorites.map((id: unknown) => String(id))
      : [];
    return {
      favorites: favorites as string[],
      favorited: Boolean(response.data?.favorited),
    };
  },
};
