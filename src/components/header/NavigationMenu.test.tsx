// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import usePokemonStore from "../../store";
import MainHeader from "./MainHeader";
import PageHeader from "./PageHeader";

vi.mock("../../hooks/useTheme", () => ({
  default: () => ({ theme: "light", toggleTheme: vi.fn() }),
}));

const getVersionGroupsList = vi.hoisted(() => vi.fn());
const getVersionGroupByName = vi.hoisted(() => vi.fn());
const getPokedexByName = vi.hoisted(() => vi.fn());
vi.mock("../../services/pokedexService", () => ({
  default: { getVersionGroupsList, getVersionGroupByName, getPokedexByName },
}));

beforeEach(() => {
  getVersionGroupsList.mockReset().mockResolvedValue({
    results: [{ name: "red-blue" }, { name: "yellow" }, { name: "new-game" }],
  });
  getVersionGroupByName.mockReset().mockResolvedValue({ pokedexes: [{ name: "kanto" }] });
  getPokedexByName.mockReset().mockImplementation((name: string) =>
    Promise.resolve({ name, names: [], pokemon_entries: [] })
  );
  usePokemonStore.getState().setGameVersionGroup("");
  usePokemonStore.setState({ pokedexes: [], selectedPokedex: "" });
  localStorage.removeItem("_selectedPokedex");
});

afterEach(cleanup);

const TestPage = () => {
  const { pathname } = useLocation();
  return (
    <>
      {pathname === "/" || pathname === "/pokemon" ? <MainHeader /> : <PageHeader />}
      <main>{pathname}</main>
    </>
  );
};

const renderPage = (path: string) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="*" element={<TestPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
};

describe("header navigation", () => {
  it.each(["/", "/pokemon", "/types", "/types/fire", "/type/fire/water", "/egg-groups", "/egg-groups/field", "/moves", "/items", "/pokemon/pikachu"])(
    "offers all destinations from %s",
    (path) => {
      renderPage(path);
      expect(screen.queryByRole("button", { name: "Go back" })).toBeNull();
      expect(screen.getByRole("button", { name: "Toggle dark/light theme" })).toBeTruthy();
      const toggle = screen.getByRole("button", { name: "Open navigation menu" });
      expect(toggle.getAttribute("aria-expanded")).toBe("false");
      fireEvent.click(toggle);
      const navigation = screen.getByRole("navigation", { name: "Main navigation" });
      for (const [label, href] of [["Pokémon", "/pokemon"], ["Types", "/types"], ["Egg Groups", "/egg-groups"], ["Moves", "/moves"], ["Items", "/items"]]) {
        expect(within(navigation).getByRole("link", { name: label }).getAttribute("href")).toBe(href);
      }
      const current = path === "/" || path.startsWith("/pokemon") ? "Pokémon"
        : path.startsWith("/type") ? "Types" : path.startsWith("/egg-groups") ? "Egg Groups" : path === "/moves" ? "Moves" : "Items";
      expect(within(navigation).getByRole("link", { name: current }).getAttribute("aria-current")).toBe("page");
      expect(toggle.getAttribute("aria-expanded")).toBe("true");
    },
  );

  it.each([["Pokémon", "/pokemon"], ["Types", "/types"], ["Egg Groups", "/egg-groups"], ["Moves", "/moves"], ["Items", "/items"]])(
    "navigates to %s and closes the menu",
    (label, destination) => {
      renderPage("/types");
      fireEvent.click(screen.getByRole("button", { name: "Open navigation menu" }));
      fireEvent.click(screen.getByRole("link", { name: label }));
      expect(screen.getByRole("main").textContent).toBe(destination);
      expect(screen.queryByRole("navigation", { name: "Main navigation" })).toBeNull();
    },
  );

  it("closes with Escape and restores focus", () => {
    renderPage("/");
    const toggle = screen.getByRole("button", { name: "Open navigation menu" });
    fireEvent.click(toggle);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("navigation", { name: "Main navigation" })).toBeNull();
    expect(document.activeElement).toBe(toggle);
  });

  it("toggles and persists Pokédex mode in both directions", () => {
    usePokemonStore.getState().setPokedexMode(false);
    renderPage("/");
    fireEvent.click(screen.getByRole("button", { name: "Open navigation menu" }));
    const toggle = screen.getByRole("switch", { name: "toggle pokedex mode" });
    expect(toggle.getAttribute("aria-checked")).toBe("false");

    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-checked")).toBe("false");
    fireEvent.click(screen.getByRole("button", { name: "No" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(toggle.getAttribute("aria-checked")).toBe("false");

    fireEvent.click(toggle);
    fireEvent.click(screen.getByRole("button", { name: "Yes" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(toggle.getAttribute("aria-checked")).toBe("true");
    expect(localStorage.getItem("_pokedexMode")).toBe("on");

    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-checked")).toBe("false");
    expect(localStorage.getItem("_pokedexMode")).toBe("off");
  });

  it("saves the selected game version across navigation and can reset it", async () => {
    renderPage("/");
    expect(getVersionGroupsList).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Open navigation menu" }));
    const select = screen.getByRole<HTMLSelectElement>("combobox", { name: "Game version" });
    expect(select.value).toBe("");
    await screen.findByRole("option", { name: "Red / Blue" });
    expect(screen.getByRole("option", { name: "New Game" })).toBeTruthy();
    expect(screen.getByText("Version filtering is not available yet.")).toBeTruthy();
    fireEvent.change(select, { target: { value: "red-blue" } });
    expect(localStorage.getItem("_gameVersionGroup")).toBe("red-blue");

    fireEvent.click(screen.getByRole("link", { name: "Moves" }));
    fireEvent.click(screen.getByRole("button", { name: "Open navigation menu" }));
    expect(screen.getByRole<HTMLSelectElement>("combobox", { name: "Game version" }).value).toBe("red-blue");
    fireEvent.change(screen.getByRole("combobox", { name: "Game version" }), { target: { value: "" } });
    expect(localStorage.getItem("_gameVersionGroup")).toBe("");
  });

  it("keeps the saved version visible and offers a retry if loading fails", async () => {
    usePokemonStore.getState().setGameVersionGroup("yellow");
    getVersionGroupsList.mockRejectedValueOnce(new Error("Network error"));
    renderPage("/");
    fireEvent.click(screen.getByRole("button", { name: "Open navigation menu" }));
    expect((await screen.findByRole("alert")).textContent).toContain("Could not load game versions.");
    expect(screen.getByRole<HTMLSelectElement>("combobox", { name: "Game version" }).value).toBe("yellow");
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    await screen.findByRole("option", { name: "Red / Blue" });
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByRole<HTMLSelectElement>("combobox", { name: "Game version" }).value).toBe("yellow");
  });

  it("reports when a saved version is no longer in the API list", async () => {
    usePokemonStore.getState().setGameVersionGroup("old-game");
    renderPage("/");
    fireEvent.click(screen.getByRole("button", { name: "Open navigation menu" }));
    expect(await screen.findByText("Saved game version is unavailable.")).toBeTruthy();
    expect(screen.getByRole<HTMLSelectElement>("combobox", { name: "Game version" }).value).toBe("old-game");
  });

  it("loads all Pokédexes and saves a selection without filtering", async () => {
    const dexes = [
      { name: "dex-one", names: [{ name: "First Dex", language: { name: "en" } }], pokemon_entries: [{ entry_number: 1 }] },
      { name: "dex-two", names: [], pokemon_entries: [] },
    ];
    getVersionGroupByName.mockResolvedValue({ pokedexes: dexes.map(({ name }) => ({ name })) });
    getPokedexByName.mockImplementation((name: string) => Promise.resolve(dexes.find((dex) => dex.name === name)));
    renderPage("/");
    fireEvent.click(screen.getByRole("button", { name: "Open navigation menu" }));
    await screen.findByRole("option", { name: "Red / Blue" });
    fireEvent.change(screen.getByRole("combobox", { name: "Game version" }), { target: { value: "red-blue" } });

    await screen.findByRole("option", { name: "First Dex" });
    expect(getVersionGroupByName).toHaveBeenCalledWith("red-blue");
    expect(getVersionGroupByName).toHaveBeenCalledTimes(3);
    expect(getPokedexByName.mock.calls.map(([name]) => name)).toEqual(["dex-one", "dex-two"]);
    expect(usePokemonStore.getState().pokedexes).toEqual(dexes);
    expect(screen.getByRole<HTMLSelectElement>("combobox", { name: "Pokédex" }).value).toBe("dex-one");
    expect(usePokemonStore.getState().selectedPokedex).toBe("dex-one");
    expect(localStorage.getItem("_selectedPokedex")).toBe("dex-one");
    expect(screen.queryByRole("option", { name: "Select a Pokédex" })).toBeNull();
    expect(screen.getByRole("option", { name: "Dex Two" })).toBeTruthy();
    fireEvent.change(screen.getByRole("combobox", { name: "Pokédex" }), { target: { value: "dex-two" } });
    expect(usePokemonStore.getState().selectedPokedex).toBe("dex-two");
    expect(localStorage.getItem("_selectedPokedex")).toBe("dex-two");
    expect(screen.getByText("Version filtering is not available yet.")).toBeTruthy();

    fireEvent.change(screen.getByRole("combobox", { name: "Game version" }), { target: { value: "" } });
    expect(usePokemonStore.getState().pokedexes).toEqual([]);
    expect(usePokemonStore.getState().selectedPokedex).toBe("");
    expect(localStorage.getItem("_selectedPokedex")).toBeNull();
  });

  it("loads a saved version before opening the menu and selects its only Pokédex", async () => {
    const dex = { name: "kanto", names: [], pokemon_entries: [] };
    usePokemonStore.getState().setGameVersionGroup("yellow");
    getVersionGroupByName.mockResolvedValue({ pokedexes: [{ name: "kanto" }] });
    getPokedexByName.mockResolvedValue(dex);
    renderPage("/");
    await waitFor(() => expect(usePokemonStore.getState().pokedexes).toEqual([dex]));
    expect(usePokemonStore.getState().selectedPokedex).toBe("kanto");
    expect(localStorage.getItem("_selectedPokedex")).toBe("kanto");
    fireEvent.click(screen.getByRole("button", { name: "Open navigation menu" }));
    expect(screen.queryByText("Pokédex: Kanto")).toBeNull();
    expect(screen.queryByRole("combobox", { name: "Pokédex" })).toBeNull();
  });

  it("restores a saved Pokédex after loading its version group", async () => {
    const dexes = [
      { name: "first", names: [], pokemon_entries: [] },
      { name: "second", names: [], pokemon_entries: [] },
    ];
    usePokemonStore.getState().setGameVersionGroup("yellow");
    usePokemonStore.getState().setSelectedPokedex("second");
    getVersionGroupByName.mockResolvedValue({ pokedexes: dexes.map(({ name }) => ({ name })) });
    getPokedexByName.mockImplementation((name: string) => Promise.resolve(dexes.find((dex) => dex.name === name)));
    renderPage("/");
    await waitFor(() => expect(usePokemonStore.getState().pokedexes).toEqual(dexes));
    fireEvent.click(screen.getByRole("button", { name: "Open navigation menu" }));
    expect(screen.getByRole<HTMLSelectElement>("combobox", { name: "Pokédex" }).value).toBe("second");
    expect(localStorage.getItem("_selectedPokedex")).toBe("second");
  });

  it("uses the first Pokédex when a saved selection is no longer available", async () => {
    const dexes = [
      { name: "first", names: [], pokemon_entries: [] },
      { name: "second", names: [], pokemon_entries: [] },
    ];
    usePokemonStore.getState().setGameVersionGroup("yellow");
    usePokemonStore.getState().setSelectedPokedex("removed");
    getVersionGroupByName.mockResolvedValue({ pokedexes: dexes.map(({ name }) => ({ name })) });
    getPokedexByName.mockImplementation((name: string) => Promise.resolve(dexes.find((dex) => dex.name === name)));
    renderPage("/");
    await waitFor(() => expect(usePokemonStore.getState().selectedPokedex).toBe("first"));
    expect(localStorage.getItem("_selectedPokedex")).toBe("first");
  });

  it("does not replace the current Pokédexes when an older request completes", async () => {
    let finishOld: (value: object) => void = () => { throw new Error("Missing request"); };
    const oldRequest = new Promise((resolve) => { finishOld = resolve; });
    const dex = { name: "new-dex", names: [], pokemon_entries: [] };
    getVersionGroupByName.mockImplementation((name: string) => Promise.resolve({
      pokedexes: [{ name: name === "red-blue" ? "old-dex" : "new-dex" }],
    }));
    getPokedexByName.mockImplementation((name: string) => name === "old-dex" ? oldRequest : Promise.resolve(dex));
    renderPage("/");
    fireEvent.click(screen.getByRole("button", { name: "Open navigation menu" }));
    await screen.findByRole("option", { name: "Red / Blue" });
    const select = screen.getByRole("combobox", { name: "Game version" });
    fireEvent.change(select, { target: { value: "red-blue" } });
    await waitFor(() => expect(getPokedexByName).toHaveBeenCalledWith("old-dex"));
    fireEvent.change(select, { target: { value: "yellow" } });
    await waitFor(() => expect(usePokemonStore.getState().pokedexes).toEqual([dex]));
    await act(async () => finishOld({ name: "old-dex", names: [], pokemon_entries: [] }));
    expect(usePokemonStore.getState().pokedexes).toEqual([dex]);
    expect(usePokemonStore.getState().selectedPokedex).toBe("new-dex");
  });

  it("reports a Pokédex load failure and retries", async () => {
    const dex = { name: "kanto", names: [], pokemon_entries: [] };
    getVersionGroupByName.mockResolvedValue({ pokedexes: [{ name: "kanto" }] });
    getPokedexByName.mockRejectedValueOnce(new Error("Network error")).mockResolvedValue(dex);
    renderPage("/");
    fireEvent.click(screen.getByRole("button", { name: "Open navigation menu" }));
    await screen.findByRole("option", { name: "Red / Blue" });
    fireEvent.change(screen.getByRole("combobox", { name: "Game version" }), { target: { value: "red-blue" } });
    expect((await screen.findByRole("alert")).textContent).toContain("Could not load Pokédexes.");
    expect(usePokemonStore.getState().pokedexes).toEqual([]);
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    await waitFor(() => expect(usePokemonStore.getState().selectedPokedex).toBe("kanto"));
  });

  it("excludes version groups without Pokédexes", async () => {
    getVersionGroupsList.mockResolvedValue({
      results: [{ name: "red-blue" }, { name: "colosseum" }, { name: "xd" }],
    });
    getVersionGroupByName.mockImplementation((name: string) => Promise.resolve({
      pokedexes: name === "red-blue" ? [{ name: "kanto" }] : [],
    }));
    renderPage("/");
    fireEvent.click(screen.getByRole("button", { name: "Open navigation menu" }));
    await screen.findByRole("option", { name: "Red / Blue" });
    expect(screen.queryByRole("option", { name: "Colosseum" })).toBeNull();
    expect(screen.queryByRole("option", { name: "XD" })).toBeNull();
    expect(getPokedexByName).not.toHaveBeenCalled();
  });

  it("resets a saved version that has no Pokédex and explains why", async () => {
    usePokemonStore.getState().setGameVersionGroup("colosseum");
    getVersionGroupsList.mockResolvedValue({ results: [{ name: "red-blue" }, { name: "colosseum" }] });
    getVersionGroupByName.mockImplementation((name: string) => Promise.resolve({
      pokedexes: name === "colosseum" ? [] : [{ name: "kanto" }],
    }));
    renderPage("/");
    fireEvent.click(screen.getByRole("button", { name: "Open navigation menu" }));
    expect(await screen.findByText("Colosseum has no Pokédex and was reset to All versions.")).toBeTruthy();
    expect(screen.getByRole<HTMLSelectElement>("combobox", { name: "Game version" }).value).toBe("");
    expect(screen.queryByRole("option", { name: "Colosseum" })).toBeNull();
    expect(localStorage.getItem("_gameVersionGroup")).toBe("");
  });

  it("reports and retries a failure to load version-group details", async () => {
    getVersionGroupByName.mockRejectedValueOnce(new Error("Network error"));
    renderPage("/");
    fireEvent.click(screen.getByRole("button", { name: "Open navigation menu" }));
    expect((await screen.findByRole("alert")).textContent).toContain("Could not load game versions.");
    expect(screen.queryByRole("option", { name: "Red / Blue" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByRole("option", { name: "Red / Blue" })).toBeTruthy();
  });

  it("renders the overlay outside the header and closes it from the backdrop", () => {
    renderPage("/");
    const toggle = screen.getByRole("button", { name: "Open navigation menu" });
    fireEvent.click(toggle);
    const navigation = screen.getByRole("navigation", { name: "Main navigation" });
    expect(navigation.parentElement).toBe(document.body);
    const backdrop = document.querySelector(".navigation-backdrop");
    expect(backdrop?.parentElement).toBe(document.body);
    if (!backdrop) throw new Error("Navigation backdrop was not rendered");
    fireEvent.click(backdrop);
    expect(screen.queryByRole("navigation", { name: "Main navigation" })).toBeNull();
    expect(document.activeElement).toBe(toggle);
  });

});
