// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render, renderHook, screen, waitFor } from "@testing-library/react";
import { type ReactNode } from "react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import usePokemonList from "../../hooks/usePokemonList";
import usePokemonStore from "../../store";
import PokemonList from "./PokemonList";

const api = vi.hoisted(() => ({
  getPokemonFormsList: vi.fn(),
  getPokemonFormByName: vi.fn(),
  getPokedexByName: vi.fn(),
  getVersionGroupByName: vi.fn(),
  getTypeByName: vi.fn(),
  getGenerationByName: vi.fn(),
}));
vi.mock("../../services/pokedexService", () => ({ default: api }));
vi.mock("../pokemonCard/PokemonCard", () => ({
  default: ({ slug }: { slug: string }) => <div data-testid="pokemon">{slug}</div>,
}));

const dex = (name: string, species: string[]) => ({
  name,
  pokemon_entries: species.map((entry, index) => ({ entry_number: index + 1, pokemon_species: { name: entry } })),
});
const national = dex("national", ["bulbasaur", "porygon", "porygon-z", "pikachu"]);
const first = dex("first", ["bulbasaur", "porygon"]);
const second = dex("second", ["porygon-z", "pikachu"]);
const forms = ["bulbasaur", "bulbasaur-special", "porygon", "porygon-z", "pikachu", "missingno"];

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter>{children}</MemoryRouter>
  </QueryClientProvider>
);
const displayed = () => screen.queryAllByTestId("pokemon").map((item) => item.textContent);

beforeEach(() => {
  usePokemonStore.setState({ gameVersionGroup: "", selectedPokedex: "", pokedexes: [] });
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  api.getPokemonFormsList.mockResolvedValue({ results: forms.map((name) => ({ name, url: "" })) });
  api.getPokedexByName.mockImplementation(async (name: string | number) => {
    if (name === 1) return national;
    if (name === "first") return first;
    if (name === "second") return second;
    throw new Error("Unknown Pokédex");
  });
  api.getVersionGroupByName.mockResolvedValue({ order: 1, pokedexes: [{ name: "first" }, { name: "second" }] });
  api.getPokemonFormByName.mockResolvedValue({ version_group: { name: "red-blue" } });
  api.getTypeByName.mockResolvedValue({ pokemon: [{ pokemon: { name: "porygon" } }, { pokemon: { name: "porygon-z" } }] });
  api.getGenerationByName.mockResolvedValue({ pokemon_species: [{ name: "porygon" }, { name: "porygon-z" }] });
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  sessionStorage.clear();
  vi.restoreAllMocks();
  vi.resetAllMocks();
});

describe("Pokémon list Pokédex filtering", () => {
  it("orders the national and selected Pokédex by entry number, keeping forms together", async () => {
    const nationalOrder = dex("national", ["pikachu", "bulbasaur", "porygon-z", "porygon"]);
    nationalOrder.pokemon_entries.reverse();
    const regionalOrder = dex("first", ["porygon", "bulbasaur"]);
    regionalOrder.pokemon_entries.reverse();
    api.getPokedexByName.mockImplementation(async (name: string | number) => {
      if (name === 1) return nationalOrder;
      if (name === "first") return regionalOrder;
      return second;
    });
    api.getPokemonFormsList.mockResolvedValue({
      results: ["bulbasaur", "porygon", "bulbasaur-special", "porygon-z", "pikachu"].map((name) => ({ name, url: "" })),
    });

    render(<PokemonList />, { wrapper });
    await waitFor(() => expect(displayed()).toEqual(["pikachu", "bulbasaur", "bulbasaur-special", "porygon-z", "porygon"]));
    act(() => usePokemonStore.getState().setGameVersionGroup("red-blue"));
    await waitFor(() => expect(displayed()).toEqual(["porygon", "bulbasaur", "bulbasaur-special"]));
    act(() => usePokemonStore.getState().setSelectedPokedex("second"));
    await waitFor(() => expect(displayed()).toEqual(["porygon-z", "pikachu"]));
  });

  it("keeps Pokédex order when search, type, and generation filters are active", async () => {
    const regionalOrder = dex("first", ["porygon-z", "porygon"]);
    api.getPokedexByName.mockImplementation(async (name: string | number) => name === 1 ? national : regionalOrder);
    api.getVersionGroupByName.mockResolvedValue({ order: 1, pokedexes: [{ name: "first" }] });
    usePokemonStore.setState({ gameVersionGroup: "red-blue" });
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter initialEntries={["/?search=porygon&type=normal&generation=I"]}>
          <PokemonList />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    await waitFor(() => expect(displayed()).toEqual(["porygon-z", "porygon"]));
  });

  it("uses the national dex, switches between selected dexes, and returns to all versions", async () => {
    render(<PokemonList />, { wrapper });
    await waitFor(() => expect(displayed()).toEqual(forms.slice(0, 5)));
    expect(api.getPokedexByName).toHaveBeenCalledWith(1);

    act(() => usePokemonStore.getState().setGameVersionGroup("red-blue"));
    await waitFor(() => expect(displayed()).toEqual(["bulbasaur", "bulbasaur-special", "porygon"]));
    expect(usePokemonStore.getState().selectedPokedex).toBe("first");

    act(() => usePokemonStore.getState().setSelectedPokedex("second"));
    await waitFor(() => expect(displayed()).toEqual(["porygon-z", "pikachu"]));

    act(() => usePokemonStore.getState().setGameVersionGroup(""));
    await waitFor(() => expect(displayed()).toEqual(forms.slice(0, 5)));
  });

  it("combines the selected Pokédex with existing search, type, and generation filters", async () => {
    usePokemonStore.setState({ gameVersionGroup: "red-blue" });
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter initialEntries={["/?search=porygon&type=normal&generation=I"]}>
          <PokemonList />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    await waitFor(() => expect(displayed()).toEqual(["porygon"]));
    act(() => usePokemonStore.getState().setSelectedPokedex("second"));
    await waitFor(() => expect(displayed()).toEqual(["porygon-z"]));
  });

  it("does not mistake a different species for a form when filtering by generation", async () => {
    api.getGenerationByName.mockResolvedValue({ pokemon_species: [{ name: "porygon" }] });
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter initialEntries={["/?search=porygon&generation=I"]}>
          <PokemonList />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    await waitFor(() => expect(displayed()).toEqual(["porygon"]));
  });

  it("waits for a saved version and ignores an older version's late response", async () => {
    let finishOld!: (value: typeof first) => void;
    api.getVersionGroupByName.mockImplementation(async (name: string) => ({
      order: 1,
      pokedexes: [{ name: name === "old" ? "first" : "second" }],
    }));
    api.getPokedexByName.mockImplementation((name: string | number) => {
      if (name === 1) return Promise.resolve(national);
      if (name === "first") return new Promise((resolve) => { finishOld = resolve; });
      return Promise.resolve(second);
    });
    usePokemonStore.setState({ gameVersionGroup: "old", selectedPokedex: "first" });
    render(<PokemonList />, { wrapper });
    await waitFor(() => expect(api.getPokedexByName).toHaveBeenCalledWith("first"));
    expect(displayed()).toEqual([]);
    expect(screen.queryByText("No Pokémon match the current search and filters.")).toBeNull();
    act(() => usePokemonStore.getState().setGameVersionGroup("new"));
    await waitFor(() => expect(displayed()).toEqual(["porygon-z", "pikachu"]));
    await act(async () => finishOld(first));
    expect(displayed()).toEqual(["porygon-z", "pikachu"]);
  });

  it("restores a saved Pokédex when its version group has loaded", async () => {
    usePokemonStore.setState({ gameVersionGroup: "red-blue", selectedPokedex: "second" });
    render(<PokemonList />, { wrapper });
    await waitFor(() => expect(displayed()).toEqual(["porygon-z", "pikachu"]));
    expect(usePokemonStore.getState().selectedPokedex).toBe("second");
  });

  it("reports a failed or unavailable selected Pokédex instead of showing unfiltered results", async () => {
    api.getVersionGroupByName.mockRejectedValue(new Error("Network error"));
    usePokemonStore.setState({ gameVersionGroup: "red-blue" });
    render(<PokemonList />, { wrapper });
    expect((await screen.findByText("Error: Network error"))).toBeTruthy();
    expect(displayed()).toEqual([]);
    cleanup();

    api.getVersionGroupByName.mockResolvedValue({ pokedexes: [] });
    render(<PokemonList />, { wrapper });
    expect(await screen.findByText("Error: No Pokédex is available for the selected game version.")).toBeTruthy();
  });

  it("reports failure to load the national Pokédex", async () => {
    api.getPokedexByName.mockRejectedValue(new Error("National Pokédex unavailable"));
    render(<PokemonList />, { wrapper });
    expect(await screen.findByText("Error: National Pokédex unavailable")).toBeTruthy();
    expect(displayed()).toEqual([]);
  });

  it("filters forms by introduction version and restores them in later and all versions", async () => {
    const pokemon = ["pikachu", "pikachu-cosplay", "pikachu-mega", "pikachu-gmax"];
    api.getPokemonFormsList.mockResolvedValue({ results: pokemon.map((name) => ({ name, url: "" })) });
    api.getPokedexByName.mockImplementation(async (name: string | number) =>
      name === 1 ? national : dex("first", ["pikachu"]));
    const orders: Record<string, number> = {
      "gold-silver": 1, "x-y": 2, "omega-ruby-alpha-sapphire": 3, "sword-shield": 4,
    };
    api.getVersionGroupByName.mockImplementation(async (name: string) => ({
      order: orders[name], pokedexes: [{ name: "first" }],
    }));
    api.getPokemonFormByName.mockImplementation(async (name: string) => ({
      version_group: { name: ({
        "pikachu-cosplay": "omega-ruby-alpha-sapphire",
        "pikachu-mega": "x-y",
        "pikachu-gmax": "sword-shield",
      } as Record<string, string>)[name] },
    }));

    usePokemonStore.setState({ gameVersionGroup: "gold-silver" });
    render(<PokemonList />, { wrapper });
    await waitFor(() => expect(displayed()).toEqual(["pikachu"]));
    act(() => usePokemonStore.getState().setGameVersionGroup("x-y"));
    await waitFor(() => expect(displayed()).toEqual(["pikachu", "pikachu-mega"]));
    act(() => usePokemonStore.getState().setGameVersionGroup("omega-ruby-alpha-sapphire"));
    await waitFor(() => expect(displayed()).toEqual(["pikachu", "pikachu-cosplay", "pikachu-mega"]));
    act(() => usePokemonStore.getState().setGameVersionGroup(""));
    await waitFor(() => expect(displayed()).toEqual(pokemon));
    expect(api.getPokemonFormByName).toHaveBeenCalledTimes(3);
  });

  it("reports failures to load form introduction data", async () => {
    api.getPokemonFormByName.mockRejectedValue(new Error("Form unavailable"));
    usePokemonStore.setState({ gameVersionGroup: "red-blue" });
    render(<PokemonList />, { wrapper });
    expect(await screen.findByText("Error: Form unavailable")).toBeTruthy();
  });

  it("does not apply the preference to other consumers of the list hook", async () => {
    usePokemonStore.setState({ gameVersionGroup: "red-blue" });
    const { result } = renderHook(() => usePokemonList({}), { wrapper });
    await waitFor(() => expect(result.current.data?.results.map(({ name }) => name)).toEqual(forms));
    expect(api.getVersionGroupByName).not.toHaveBeenCalled();
    expect(api.getPokedexByName).not.toHaveBeenCalled();
  });
});
