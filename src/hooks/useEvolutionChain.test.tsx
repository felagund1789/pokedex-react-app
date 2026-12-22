// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import usePokemonStore from "../store";
import useEvolutionChain from "./useEvolutionChain";

const api = vi.hoisted(() => ({ resource: vi.fn(), getVersionGroupByName: vi.fn() }));
vi.mock("../services/pokedexService", () => ({ default: api }));
vi.mock("./usePokemonInfo", () => ({
  default: () => ({ pokemonSpecies: { evolution_chain: { url: "chain" } } }),
}));

afterEach(() => {
  cleanup();
  usePokemonStore.setState({ gameVersionGroup: "" });
  vi.resetAllMocks();
});

describe("useEvolutionChain", () => {
  it("filters the detail view and restores the original chain for all versions", async () => {
    const chain = {
      chain: {
        species: { name: "source", url: "species" },
        evolves_to: [{
          species: { name: "target" },
          evolution_details: [{ version_group: { name: "new" } }],
          evolves_to: [],
        }],
      },
    };
    api.resource.mockImplementation(async (url: string) => {
      if (url === "chain") return chain;
      if (url === "species") return { varieties: [{ is_default: true, pokemon: { name: "source", url: "pokemon" } }] };
      if (url === "pokemon") return { forms: [{ name: "source", url: "form" }] };
      if (url === "form") return { name: "source", is_default: true, version_group: { name: "old" } };
      throw new Error(`Unknown resource: ${url}`);
    });
    api.getVersionGroupByName.mockImplementation(async (name: string) => ({
      order: name === "old" ? 1 : 2,
    }));
    usePokemonStore.setState({ gameVersionGroup: "old" });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: ReactNode }) =>
      <QueryClientProvider client={client}>{children}</QueryClientProvider>;
    const { result } = renderHook(() => useEvolutionChain({ slug: "source" }), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.roots[0].evolves_to).toHaveLength(0);
    expect(chain.chain.evolves_to).toHaveLength(1);

    act(() => usePokemonStore.setState({ gameVersionGroup: "" }));
    await waitFor(() => expect(result.current.data?.roots[0].evolves_to).toHaveLength(1));
    expect(api.resource.mock.calls.filter(([url]) => url === "chain")).toHaveLength(1);
  });
});
