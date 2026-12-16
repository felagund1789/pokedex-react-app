import type { Pokemon, PokemonForm, PokemonSpecies } from "pokeapi-js-wrapper";
import { create } from "zustand";
import types from "./assets/types";

export type Generation = "I" | "II" | "III" | "IV" | "V" | "VI" | "VII" | "VIII" | "IX";
export type PokemonTypeName = keyof typeof types;
export const generations: Generation[] = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX"];

type Language = "ja" | "ja-Hrkt" | "ko" | "fr" | "de" | "es" | "it" | "en" | "zh-Hans" | "zh-Hant";

export type PokemonInfo = {
  pokemonForm: PokemonForm;
  pokemon: Pokemon;
  pokemonSpecies: PokemonSpecies;
  habitat?: string;
  generation?: string;
};

type State = {
  pokedexMode?: boolean;
  language: Language;
  pokemonMap: Map<string, PokemonInfo>;
  favorites: Set<string>;
};

type Actions = {
  setLanguage: (language: State["language"]) => void;
  setPokedexMode: (pokedexMode: boolean) => void;
  addPokemonInfo: (slug: string, pokemonInfo: PokemonInfo) => void;
  getPokemonInfo: (slug: string) => PokemonInfo | undefined;
  addFavorite: (slug: string) => void;
  removeFavorite: (slug: string) => void;
  isFavorite: (slug: string) => boolean;
  getFavorites: () => Set<string>;
};

const usePokemonStore = create<State & Actions>((set) => ({
  language: "en",
  pokedexMode: (() => {
    const stored = localStorage.getItem("_pokedexMode");
    return stored === null ? undefined : stored === "on";
  })(),
  setPokedexMode: (pokedexMode) => {
    localStorage.setItem("_pokedexMode", pokedexMode ? "on" : "off");
    set({ pokedexMode });
  },
  setLanguage: (language) => set({ language }),
  pokemonMap: new Map(),
  addPokemonInfo: (slug, pokemonInfo) =>
    set((state) => {
      const pokemonMap = new Map(state.pokemonMap);
      pokemonMap.set(slug, pokemonInfo);
      return { pokemonMap };
    }),
  getPokemonInfo: (slug): PokemonInfo | undefined => usePokemonStore.getState().pokemonMap.get(slug),
  favorites: (() => {
    const stored = localStorage.getItem("_favorites");
    return stored ? new Set(JSON.parse(stored)) : new Set();
  })(),
  addFavorite: (slug) =>
    set((state) => {
      const favorites = new Set(state.favorites);
      favorites.add(slug);
      localStorage.setItem("_favorites", JSON.stringify(Array.from(favorites)));
      return { favorites };
    }),
  removeFavorite: (slug) =>
    set((state) => {
      const favorites = new Set(state.favorites);
      favorites.delete(slug);
      localStorage.setItem("_favorites", JSON.stringify(Array.from(favorites)));
      return { favorites };
    }),
  isFavorite: (slug): boolean => usePokemonStore.getState().favorites.has(slug),
  getFavorites: (): Set<string> => usePokemonStore.getState().favorites,
}));

export default usePokemonStore;
