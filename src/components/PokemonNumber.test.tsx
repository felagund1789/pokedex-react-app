// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { PokemonSpecies } from "pokeapi-js-wrapper";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useVersionGroupPokedexes } from "../hooks/useVersionGroups";
import usePokemonStore from "../store";
import PokemonNumber from "./PokemonNumber";
import PokemonCard from "./pokemonCard/PokemonCard";
import PokemonInfoHeaderCard from "./pokemonInfoHeaderCard/PokemonInfoHeaderCard";

const api = vi.hoisted(() => ({
  getVersionGroupByName: vi.fn(),
  getPokedexByName: vi.fn(),
}));
vi.mock("../services/pokedexService", () => ({ default: api }));
vi.mock("../hooks/usePokemonColor", () => ({ default: () => undefined }));
vi.mock("../hooks/usePokemonInfo", () => ({
  default: () => ({ pokemonSpecies: species, pokemonName: "Pikachu", types: [] }),
}));
vi.mock("./pokemonSpeciesDesignation/PokemonSpeciesDesignation", () => ({ default: () => null }));

const species = {
  pokedex_numbers: [
    { pokedex: { name: "national" }, entry_number: 25 },
    { pokedex: { name: "kanto" }, entry_number: 10 },
  ],
} as PokemonSpecies;

const Selector = () => {
  const gameVersionGroup = usePokemonStore((state) => state.gameVersionGroup);
  useVersionGroupPokedexes(gameVersionGroup);
  return null;
};

const renderNumber = (pokemonSpecies: PokemonSpecies = species, onClick?: () => void) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <Selector />
    <div onClick={onClick}><PokemonNumber species={pokemonSpecies} /></div>
  </QueryClientProvider>,
);

beforeEach(() => {
  usePokemonStore.setState({ gameVersionGroup: "", selectedPokedex: "national", pokedexes: [] });
  api.getVersionGroupByName.mockReset();
  api.getPokedexByName.mockReset();
  api.getVersionGroupByName.mockResolvedValue({ pokedexes: [{ name: "kanto" }, { name: "johto" }] });
  api.getPokedexByName.mockImplementation(async (name: string) => ({ name }));
});

afterEach(() => {
  cleanup();
  localStorage.removeItem("_gameVersionGroup");
  localStorage.removeItem("_selectedPokedex");
});

describe("Pokédex numbers", () => {
  it("uses the selected regional number and labels the National fallback", async () => {
    renderNumber();
    expect(screen.getByText("#025")).toBeTruthy();

    act(() => usePokemonStore.getState().setGameVersionGroup("red-blue"));
    await screen.findByText("#010");
    act(() => usePokemonStore.getState().setSelectedPokedex("johto"));
    expect(screen.getByText("National")).toBeTruthy();
    expect(screen.getByText(/#025/)).toBeTruthy();

    act(() => usePokemonStore.getState().setGameVersionGroup(""));
    expect(screen.getByText("#025")).toBeTruthy();
    expect(screen.queryByText("National")).toBeNull();
  });

  it("waits for the game Pokédex instead of showing a premature fallback", async () => {
    let resolve!: (value: { pokedexes: { name: string }[] }) => void;
    api.getVersionGroupByName.mockReturnValue(new Promise((done) => { resolve = done; }));
    usePokemonStore.setState({ gameVersionGroup: "red-blue" });
    renderNumber();
    expect(screen.getByRole("status").textContent).toContain("Loading Pokédex");
    expect(screen.queryByText(/#025/)).toBeNull();
    await act(async () => resolve({ pokedexes: [{ name: "kanto" }] }));
    expect(await screen.findByText("#010")).toBeTruthy();
  });

  it("updates both cards and the details header when the selected Pokédex changes", async () => {
    usePokemonStore.setState({ gameVersionGroup: "red-blue", selectedPokedex: "johto" });
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <Selector />
        <PokemonCard slug="pikachu" />
        <PokemonInfoHeaderCard slug="pikachu" />
      </QueryClientProvider>,
    );
    expect(await screen.findAllByText("National")).toHaveLength(2);
    expect(screen.getAllByText(/#025/)).toHaveLength(2);
    act(() => usePokemonStore.getState().setSelectedPokedex("kanto"));
    expect(screen.getAllByText("#010")).toHaveLength(2);
    expect(screen.queryByText("National")).toBeNull();
  });

  it("reports loading failures and retries without activating the card", async () => {
    api.getVersionGroupByName.mockRejectedValueOnce(new Error("network error"));
    usePokemonStore.setState({ gameVersionGroup: "red-blue" });
    const clickCard = vi.fn();
    renderNumber(species, clickCard);
    expect((await screen.findByRole("alert")).textContent).toContain("Could not load Pokédex");
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(clickCard).not.toHaveBeenCalled();
    expect(await screen.findByText("#010")).toBeTruthy();
  });

  it("distinguishes an unavailable Pokédex or National entry from a number", async () => {
    api.getVersionGroupByName.mockResolvedValue({ pokedexes: [] });
    usePokemonStore.setState({ gameVersionGroup: "red-blue" });
    renderNumber({ ...species, pokedex_numbers: [] });
    await waitFor(() => expect(screen.getByText("No Pokédex available for this game.")).toBeTruthy());
    act(() => usePokemonStore.getState().setGameVersionGroup(""));
    expect(screen.getByText("Pokédex number unavailable.")).toBeTruthy();
  });
});
