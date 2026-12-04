const KEY = "favorites";

export const getFavorites = (): string[] => {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export const isFavorite = (slug: string) => getFavorites().includes(slug);

export const setFavorite = (slug: string, value: boolean) => {
  const rest = getFavorites().filter((s) => s !== slug);
  localStorage.setItem(KEY, JSON.stringify(value ? [...rest, slug] : rest));
};
