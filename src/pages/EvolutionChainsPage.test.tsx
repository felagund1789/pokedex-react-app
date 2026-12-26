// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import usePokemonStore from "../store";
import EvolutionChainsPage from "./EvolutionChainsPage";

const api = vi.hoisted(() => ({
  getEvolutionChainsList: vi.fn(),
  resource: vi.fn(),
  getVersionGroupByName: vi.fn(),
}));

vi.mock("../services/pokedexService", () => ({ default: api }));
vi.mock("../components/header/PageHeader", () => ({ default: () => <header /> }));
vi.mock("../hooks/useDefaultPokemonForm", () => ({
  default: (species: { name: string }) => ({ data: species.name }),
}));
vi.mock("../components/pokemonCard/PokemonCard", () => ({
  default: ({ slug, onClick }: { slug: string; onClick: () => void }) =>
    <button onClick={onClick}>{slug}</button>,
}));
vi.mock("../components/evolutionDetails/EvolutionDetailsCard", () => ({
  default: ({ details }: { details: { label: string } }) => <span>{details.label}</span>,
}));
vi.mock("react-infinite-scroll-component", () => ({
  default: ({ children, hasMore, next }: { children: ReactNode; hasMore: boolean; next: () => void }) => (
    <div>{children}{hasMore && <button onClick={next}>Show more</button>}</div>
  ),
}));

const resource = (name: string) => ({ name, url: name });
const method = (label: string, required?: string, evolved?: string, version?: string) => ({
  label,
  trigger: resource("level-up"),
  required_pokemon_form: required ? resource(required) : null,
  evolved_pokemon_form: evolved ? resource(evolved) : null,
  version_group: version ? resource(version) : null,
});
interface Node {
  species: ReturnType<typeof resource>;
  evolution_details: ReturnType<typeof method>[];
  evolves_to: Node[];
}
const node = (name: string, details: Node["evolution_details"] = [], children: Node[] = []): Node => ({
  species: resource(name),
  evolution_details: details,
  evolves_to: children,
});

const introductions = new Map<string, string>();
const useChains = (...roots: Node[]) => {
  api.getEvolutionChainsList.mockResolvedValue({
    results: roots.map((_, index) => ({ url: `chain-${index}` })),
    next: null,
  });
  api.resource.mockImplementation(async (url: string) => {
    if (url.startsWith("chain-")) {
      const index = Number(url.replace("chain-", ""));
      if (!roots[index]) throw new Error(`Unknown resource: ${url}`);
      return { chain: roots[index] };
    }
    if (url.startsWith("pokemon:")) return { forms: [resource(`form:${url.slice(8)}`)] };
    if (url.startsWith("form:")) {
      const name = url.slice(5);
      return { name, is_default: true, version_group: resource(introductions.get(name) ?? "old") };
    }
    return { varieties: [{ is_default: true, pokemon: resource(`pokemon:${url}`) }] };
  });
};

const Location = () => <div data-testid="location">{useLocation().pathname}</div>;
const renderPage = () => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter initialEntries={["/evolution-chains"]}>
      <Location />
      <EvolutionChainsPage />
    </MemoryRouter>
  </QueryClientProvider>,
);

const displayedChains = () =>
  Array.from(document.querySelectorAll<HTMLElement>(".evolution-chains-list__group > .evolution-card"));

const pokemonIn = (chain: HTMLElement) =>
  within(chain).getAllByRole("button").map((button) => button.textContent);

beforeEach(() => {
  introductions.clear();
  usePokemonStore.setState({ gameVersionGroup: "" });
  useChains();
});

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

describe("EvolutionChainsPage", () => {
  it("loads evolution chains in pages of 20 and navigates to Pokémon details", async () => {
    const roots = Array.from({ length: 25 }, (_, index) => node(`pokemon-${index}`));
    api.getEvolutionChainsList.mockImplementation(async ({ offset, limit }: { offset: number; limit: number }) => ({
      results: roots.slice(offset, offset + limit).map((_, index) => ({ url: `chain-${offset + index}` })),
      next: offset + limit < roots.length ? "next" : null,
    }));
    api.resource.mockImplementation(async (url: string) => ({
      chain: roots[Number(url.replace("chain-", ""))],
    }));

    renderPage();
    expect(await screen.findByRole("button", { name: "pokemon-19" })).toBeTruthy();
    expect(document.title).toBe("Pokédex | Evolution Chains");
    expect(screen.getByRole("heading", { name: "Evolution Chains" })).toBeTruthy();
    expect(api.getEvolutionChainsList).toHaveBeenCalledWith({ offset: 0, limit: 20 });
    expect(api.resource).toHaveBeenCalledTimes(20);
    expect(screen.queryByRole("button", { name: "pokemon-20" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Show more" }));
    expect(await screen.findByRole("button", { name: "pokemon-24" })).toBeTruthy();
    expect(api.getEvolutionChainsList).toHaveBeenCalledWith({ offset: 20, limit: 20 });
    expect(api.resource).toHaveBeenCalledTimes(25);
    expect(displayedChains()).toHaveLength(25);
    expect(screen.queryByRole("button", { name: "Show more" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "pokemon-24" }));
    expect(screen.getByTestId("location").textContent).toBe("/pokemon/pokemon-24");
  });

  it("shows loading and then an empty state for an empty list", async () => {
    let resolveList!: (value: { results: never[]; next: null }) => void;
    api.getEvolutionChainsList.mockReturnValue(new Promise((resolve) => { resolveList = resolve; }));
    const { container } = renderPage();
    expect(container.querySelector(".loading-bar.loading")).toBeTruthy();
    expect(screen.queryByText("No evolution chains found.")).toBeNull();
    resolveList({ results: [], next: null });
    expect(await screen.findByText("No evolution chains found.")).toBeTruthy();
    await waitFor(() => expect(container.querySelector(".loading-bar.loading")).toBeNull());
    expect(api.resource).not.toHaveBeenCalled();
  });

  it("reports a list request failure without showing the empty state", async () => {
    api.getEvolutionChainsList.mockRejectedValue(new Error("List unavailable"));
    renderPage();
    expect((await screen.findByRole("alert")).textContent).toContain("Error loading evolution chains: List unavailable");
    expect(screen.queryByText("No evolution chains found.")).toBeNull();
  });

  it("keeps loaded chains visible when the next page fails", async () => {
    api.getEvolutionChainsList
      .mockResolvedValueOnce({ results: [{ url: "chain-0" }], next: "next" })
      .mockRejectedValueOnce(new Error("Next page unavailable"));
    api.resource.mockResolvedValue({ chain: node("pichu") });
    renderPage();
    expect(await screen.findByRole("button", { name: "pichu" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Show more" }));
    expect((await screen.findByRole("alert")).textContent).toContain("Next page unavailable");
    expect(api.getEvolutionChainsList).toHaveBeenLastCalledWith({ offset: 1, limit: 20 });
    expect(screen.getByRole("button", { name: "pichu" })).toBeTruthy();
    expect(displayedChains()).toHaveLength(1);
  });

  it("reports an individual chain failure while rendering successful chains", async () => {
    useChains(node("pichu"), node("vulpix"));
    api.resource.mockImplementation(async (url: string) => {
      if (url === "chain-0") return { chain: node("pichu") };
      throw new Error("Chain unavailable");
    });
    renderPage();
    expect((await screen.findByRole("alert")).textContent).toContain("Error loading an evolution chain: Chain unavailable");
    expect(screen.getByRole("button", { name: "pichu" })).toBeTruthy();
    expect(screen.queryByText("No evolution chains found.")).toBeNull();
  });

  it("shows Pichu's default and Alolan Raichu branches in one chain", async () => {
    useChains(node("pichu", [], [
      node("pikachu", [method("friendship")], [
        node("raichu", [
          method("raichu", "pikachu"),
          method("alolan raichu", "pikachu", "raichu-alola"),
        ]),
      ]),
    ]));
    renderPage();
    await screen.findByRole("button", { name: "raichu-alola" });
    const chains = displayedChains();
    expect(chains).toHaveLength(1);
    expect(pokemonIn(chains[0])).toEqual(["pichu", "pikachu", "raichu", "raichu-alola"]);
  });

  it("shows default and regional Vulpix evolutions as separate chains", async () => {
    useChains(node("vulpix", [], [
      node("ninetales", [
        method("default"),
        method("alolan", "vulpix-alola", "ninetales-alola"),
      ]),
    ]));
    renderPage();
    await screen.findByRole("button", { name: "ninetales-alola" });
    expect(displayedChains().map(pokemonIn)).toEqual([
      ["vulpix", "ninetales"],
      ["vulpix-alola", "ninetales-alola"],
    ]);
  });

  it("renders both Geodude chains once without mixing their forms", async () => {
    useChains(node("geodude", [], [
      node("graveler", [
        method("default first"),
        method("alolan first", "geodude-alola", "graveler-alola"),
        method("alolan first alternative", "geodude-alola", "graveler-alola"),
      ], [
        node("golem", [
          method("default second"),
          method("alolan second", "graveler-alola", "golem-alola"),
        ]),
      ]),
    ]));
    renderPage();
    await screen.findByRole("button", { name: "golem-alola" });
    expect(displayedChains().map(pokemonIn)).toEqual([
      ["geodude", "graveler", "golem"],
      ["geodude-alola", "graveler-alola", "golem-alola"],
    ]);
  });

  it("groups both Galarian Slowpoke branches into one alternate chain", async () => {
    useChains(node("slowpoke", [], [
      node("slowbro", [
        method("default bro"),
        method("galar bro", "slowpoke-galar", "slowbro-galar"),
        method("galar bro alternative", "slowpoke-galar", "slowbro-galar"),
      ]),
      node("slowking", [method("default king"), method("galar king", "slowpoke-galar", "slowking-galar")]),
    ]));
    renderPage();
    await screen.findByRole("button", { name: "slowking-galar" });
    expect(displayedChains().map(pokemonIn)).toEqual([
      ["slowpoke", "slowbro", "slowking"],
      ["slowpoke-galar", "slowbro-galar", "slowking-galar"],
    ]);
  });

  it("filters methods and branches by introduction version, and updates when the version changes", async () => {
    useChains(node("source", [], [
      node("middle", [
        method("old", undefined, undefined, "old"),
        method("new alternate", "source-alternate", "middle-alternate", "new"),
      ], [
        node("later", [method("later method", undefined, undefined, "new")]),
        node("unversioned", [method("unversioned method")]),
        node("no-details"),
      ]),
      node("future", [method("future method", undefined, undefined, "new")]),
    ]));
    const orders: Record<string, number> = { old: 1, new: 2 };
    api.getVersionGroupByName.mockImplementation(async (name: string) => ({ order: orders[name] }));
    usePokemonStore.setState({ gameVersionGroup: "old" });
    renderPage();

    expect(await screen.findByText("old")).toBeTruthy();
    expect(screen.getByText("unversioned")).toBeTruthy();
    expect(screen.getByText("no-details")).toBeTruthy();
    expect(screen.queryByText("future")).toBeNull();
    expect(screen.queryByText("later")).toBeNull();
    expect(screen.queryByText("source-alternate")).toBeNull();

    usePokemonStore.setState({ gameVersionGroup: "new" });
    expect(await screen.findByText("source-alternate")).toBeTruthy();
    expect(screen.getAllByText("later").length).toBeGreaterThan(0);
    expect(screen.getAllByText("future").length).toBeGreaterThan(0);

    usePokemonStore.setState({ gameVersionGroup: "old" });
    await waitFor(() => expect(screen.queryByText("source-alternate")).toBeNull());
    usePokemonStore.setState({ gameVersionGroup: "" });
    await waitFor(() => expect(screen.getByText("source-alternate")).toBeTruthy());
    expect(api.resource.mock.calls.filter(([url]) => url === "chain-0")).toHaveLength(1);
  });

  it("reports a version group lookup failure", async () => {
    useChains(node("source", [], [node("target", [method("method", undefined, undefined, "missing")])]));
    api.getVersionGroupByName.mockImplementation(async (name: string) => {
      if (name === "missing") throw new Error("Version unavailable");
      return { order: 1 };
    });
    usePokemonStore.setState({ gameVersionGroup: "old" });
    renderPage();
    expect((await screen.findByRole("alert")).textContent).toContain("Version unavailable");
    expect(screen.queryByText("target")).toBeNull();
  });

  it("promotes all available descendants of an unavailable root", async () => {
    useChains(
      node("pichu", [], [node("pikachu", [method("friendship", undefined, undefined, "new")], [
        node("raichu", [method("stone", undefined, undefined, "old")]),
      ])]),
      node("tyrogue", [], [
        node("hitmonlee", [method("lee", undefined, undefined, "new")]),
        node("hitmonchan", [method("chan", undefined, undefined, "new")]),
        node("hitmontop", [method("top", undefined, undefined, "new")]),
      ]),
      node("future", [], []),
    );
    for (const name of ["pichu", "tyrogue", "hitmontop", "future"]) introductions.set(name, "new");
    api.getVersionGroupByName.mockImplementation(async (name: string) => ({ order: name === "old" ? 1 : 2 }));
    usePokemonStore.setState({ gameVersionGroup: "old" });
    renderPage();

    expect(await screen.findByText("raichu")).toBeTruthy();
    expect(await screen.findByText("hitmonchan")).toBeTruthy();
    expect(displayedChains().map(pokemonIn)).toEqual([
      ["pikachu", "raichu"], ["hitmonlee"], ["hitmonchan"],
    ]);
    expect(screen.queryByText("pichu")).toBeNull();
    expect(screen.queryByText("tyrogue")).toBeNull();
    expect(screen.queryByText("hitmontop")).toBeNull();
    expect(screen.queryByText("future")).toBeNull();

    usePokemonStore.setState({ gameVersionGroup: "" });
    expect(await screen.findByText("pichu")).toBeTruthy();
    expect(await screen.findByText("tyrogue")).toBeTruthy();
  });
});