const KEY = "caught";

export const getCaught = (): string[] => {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export const isCaught = (slug: string) => getCaught().includes(slug);

export const setCaught = (slug: string, value: boolean) => {
  const rest = getCaught().filter((s) => s !== slug);
  localStorage.setItem(KEY, JSON.stringify(value ? [...rest, slug] : rest));
};
