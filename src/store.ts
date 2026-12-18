import type { PokedexObject, Pokemon, PokemonForm, PokemonSpecies } from "pokeapi-js-wrapper";
import { create } from "zustand";
import types from "./assets/types";

export type Generation = "I" | "II" | "III" | "IV" | "V" | "VI" | "VII" | "VIII" | "IX";
export type PokemonTypeName = keyof typeof types;
export const generations: Generation[] = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX"];

export type Language = "ja" | "ja-Hrkt" | "ko" | "fr" | "de" | "es" | "it" | "en" | "zh-Hans" | "zh-Hant";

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
  gameVersionGroup: string;
  pokedexes: PokedexObject[];
  selectedPokedex: string;
  pokemonMap: Map<string, PokemonInfo>;
  favorites: Set<string>;
};

type Actions = {
  setLanguage: (language: State["language"]) => void;
  setGameVersionGroup: (gameVersionGroup: string) => void;
  setPokedexes: (gameVersionGroup: string, pokedexes: PokedexObject[]) => void;
  setSelectedPokedex: (name: string) => void;
  setPokedexMode: (pokedexMode: boolean) => void;
  addPokemonInfo: (slug: string, pokemonInfo: PokemonInfo) => void;
  getPokemonInfo: (slug: string) => PokemonInfo | undefined;
  addFavorite: (slug: string) => void;
  removeFavorite: (slug: string) => void;
  isFavorite: (slug: string) => boolean;
  getFavorites: () => Set<string>;
  caught: Set<string>;
  addCaught: (slug: string) => void;
  removeCaught: (slug: string) => void;
  isCaught: (slug: string) => boolean;
};

const FAVORITES_KEY = "_favorites";
const CAUGHT_KEY = "_caught";
const POKEDEX_MODE_KEY = "_pokedexMode";
const LANGUAGE_KEY = "_language";
const GAME_VERSION_GROUP_KEY = "_gameVersionGroup";
const SELECTED_POKEDEX_KEY = "_selectedPokedex";

const usePokemonStore = create<State & Actions>((set, get) => ({
  language: (() => {
    const stored = localStorage.getItem(LANGUAGE_KEY);
    return stored === null ? "en" : (stored as Language);
  })(),
  gameVersionGroup: localStorage.getItem(GAME_VERSION_GROUP_KEY) ?? "",
  pokedexes: [],
  selectedPokedex: localStorage.getItem(SELECTED_POKEDEX_KEY) ?? "national",
  pokedexMode: (() => {
    const stored = localStorage.getItem(POKEDEX_MODE_KEY);
    return stored === null ? undefined : stored === "on";
  })(),
  setPokedexMode: (pokedexMode) => {
    localStorage.setItem(POKEDEX_MODE_KEY, pokedexMode ? "on" : "off");
    set({ pokedexMode });
  },
  setLanguage: (language) => {
    localStorage.setItem(LANGUAGE_KEY, language);
    set({ language });
  },
  setGameVersionGroup: (gameVersionGroup) => {
    if (get().gameVersionGroup === gameVersionGroup) return;
    localStorage.setItem(GAME_VERSION_GROUP_KEY, gameVersionGroup);
    localStorage.removeItem(SELECTED_POKEDEX_KEY);
    set({ gameVersionGroup, pokedexes: [], selectedPokedex: "national" });
  },
  setPokedexes: (gameVersionGroup, pokedexes) => {
    if (get().gameVersionGroup !== gameVersionGroup) return;
    const selected = get().selectedPokedex;
    const selectedPokedex = pokedexes.some(({ name }) => name === selected)
      ? selected
      : pokedexes[0]?.name ?? "";
    if (selectedPokedex) localStorage.setItem(SELECTED_POKEDEX_KEY, selectedPokedex);
    else localStorage.removeItem(SELECTED_POKEDEX_KEY);
    set({ pokedexes, selectedPokedex });
  },
  setSelectedPokedex: (selectedPokedex) => {
    if (selectedPokedex) localStorage.setItem(SELECTED_POKEDEX_KEY, selectedPokedex);
    else localStorage.removeItem(SELECTED_POKEDEX_KEY);
    set({ selectedPokedex });
  },
  pokemonMap: new Map(),
  addPokemonInfo: (slug, pokemonInfo) =>
    set((state) => {
      const pokemonMap = new Map(state.pokemonMap);
      pokemonMap.set(slug, pokemonInfo);
      return { pokemonMap };
    }),
  getPokemonInfo: (slug): PokemonInfo | undefined => usePokemonStore.getState().pokemonMap.get(slug),
  favorites: (() => {
    const stored = localStorage.getItem(FAVORITES_KEY);
    return stored ? new Set(JSON.parse(stored)) : new Set();
  })(),
  addFavorite: (slug) =>
    set((state) => {
      const favorites = new Set(state.favorites);
      favorites.add(slug);
      localStorage.setItem(FAVORITES_KEY, JSON.stringify(Array.from(favorites)));
      return { favorites };
    }),
  removeFavorite: (slug) =>
    set((state) => {
      const favorites = new Set(state.favorites);
      favorites.delete(slug);
      localStorage.setItem(FAVORITES_KEY, JSON.stringify(Array.from(favorites)));
      return { favorites };
    }),
  isFavorite: (slug): boolean => usePokemonStore.getState().favorites.has(slug),
  getFavorites: (): Set<string> => usePokemonStore.getState().favorites,
  caught: (() => {
    const stored = localStorage.getItem(CAUGHT_KEY);
    return stored ? new Set(JSON.parse(stored)) : new Set();
  })(),
  addCaught: (slug) =>
    set((state) => {
      const caught = new Set(state.caught);
      caught.add(slug);
      localStorage.setItem(CAUGHT_KEY, JSON.stringify(Array.from(caught)));
      return { caught };
    }),
  removeCaught: (slug) =>
    set((state) => {
      const caught = new Set(state.caught);
      caught.delete(slug);
      localStorage.setItem(CAUGHT_KEY, JSON.stringify(Array.from(caught)));
      return { caught };
    }),
  isCaught: (slug): boolean => usePokemonStore.getState().caught.has(slug),
}));

export default usePokemonStore;
