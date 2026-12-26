// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import usePokemonInfo from "../../hooks/usePokemonInfo";
import usePokemonStore from "../../store";
import PokemonDescriptionCard from "./PokemonDescriptionCard";

const api = vi.hoisted(() => ({ getVersionGroupByName: vi.fn() }));
vi.mock("../../services/pokedexService", () => ({ default: api }));
vi.mock("../../hooks/usePokemonInfo", () => ({ default: vi.fn() }));

const entry = (version: string, flavorText: string, language = "en") => ({
  version: { name: version },
  language: { name: language },
  flavor_text: flavorText,
});

beforeEach(() => {
  usePokemonStore.setState({ language: "en", gameVersionGroup: "" });
  api.getVersionGroupByName.mockReset();
  api.getVersionGroupByName.mockImplementation(async (name: string) => ({
    versions: (name === "red-blue" ? ["red", "blue"] : ["yellow"]).map((version) => ({ name: version })),
  }));
  vi.mocked(usePokemonInfo).mockReturnValue({
    pokemonSpecies: {
      flavor_text_entries: [
        entry("red", "Same\ntext"),
        entry("blue", "Same\ftext"),
        entry("yellow", "Yellow’s text"),
        entry("red", "Texte français", "fr"),
      ],
    },
  } as ReturnType<typeof usePokemonInfo>);
});

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

const renderCard = () => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <PokemonDescriptionCard slug="example" />
  </QueryClientProvider>,
);

describe("PokemonDescriptionCard", () => {
  it("shows all sanitized entries with their version, including identical descriptions", () => {
    renderCard();
    expect(screen.getAllByText("Same text")).toHaveLength(2);
    expect(screen.getByText("Yellow's text")).toBeTruthy();
    expect(screen.getByText("Red")).toBeTruthy();
    expect(screen.getByText("Blue")).toBeTruthy();
    expect(screen.getByText("Yellow")).toBeTruthy();
    expect(screen.getAllByRole("button", { name: /Show description/ })).toHaveLength(3);
    expect(api.getVersionGroupByName).not.toHaveBeenCalled();
  });

  it("filters by selected group and language and resets the active slide", async () => {
    const { container } = renderCard();
    fireEvent.click(screen.getByRole("button", { name: "Show description 3" }));
    act(() => usePokemonStore.getState().setGameVersionGroup("red-blue"));
    await waitFor(() => expect(screen.getByText("Blue")).toBeTruthy());
    expect(screen.queryByText("Yellow")).toBeNull();
    expect(screen.getAllByText("Same text")).toHaveLength(2);
    expect((container.querySelector(".pokemon-description-track") as HTMLElement).style.transform)
      .toContain("-0%");

    act(() => usePokemonStore.getState().setLanguage("fr"));
    expect(screen.getByText("Texte français")).toBeTruthy();
    expect(screen.queryByText("Blue")).toBeNull();

    act(() => usePokemonStore.getState().setGameVersionGroup("yellow"));
    await waitFor(() => expect(api.getVersionGroupByName).toHaveBeenCalledWith("yellow"));
    await waitFor(() => expect(screen.queryByRole("status")).toBeNull());
    expect(screen.queryByText("Texte français")).toBeNull();
    expect(screen.getByText("No description available for this game and language.")).toBeTruthy();

    act(() => usePokemonStore.getState().setGameVersionGroup(""));
    expect(screen.getByText("Texte français")).toBeTruthy();
    expect(screen.queryByText("No description available for this game and language.")).toBeNull();
  });

  it("reports version group errors and allows retrying", async () => {
    usePokemonStore.setState({ gameVersionGroup: "red-blue" });
    api.getVersionGroupByName.mockRejectedValueOnce(new Error("network error"));
    renderCard();
    expect((await screen.findByRole("alert")).textContent).toContain("Could not load game version");
    expect(screen.queryByText("No description available for this game and language.")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByText("Red")).toBeTruthy();
  });

  it("does not claim a description is missing while the species is still loading", async () => {
    usePokemonStore.setState({ gameVersionGroup: "red-blue" });
    vi.mocked(usePokemonInfo).mockReturnValue({} as ReturnType<typeof usePokemonInfo>);
    renderCard();
    await waitFor(() => expect(screen.queryByRole("status")).toBeNull());
    expect(screen.queryByText("No description available for this game and language.")).toBeNull();
  });
});
