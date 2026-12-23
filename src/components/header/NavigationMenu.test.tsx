// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createBrowserRouter, MemoryRouter, Route, RouterProvider, Routes, useLocation } from "react-router-dom";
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
const generation = { name: "generation-i", url: "https://pokeapi.co/api/v2/generation/1/" };
vi.mock("../../services/pokedexService", () => ({
  default: { getVersionGroupsList, getVersionGroupByName, getPokedexByName },
}));

beforeEach(() => {
  getVersionGroupsList.mockReset().mockResolvedValue({
    results: [{ name: "red-blue" }, { name: "yellow" }, { name: "new-game" }],
  });
  getVersionGroupByName.mockReset().mockResolvedValue({ pokedexes: [{ name: "kanto" }], generation });
  getPokedexByName.mockReset().mockImplementation((name: string) =>
    Promise.resolve({ name, names: [], pokemon_entries: [] })
  );
  usePokemonStore.getState().setGameVersionGroup("");
  usePokemonStore.setState({ pokedexes: [], selectedPokedex: "" });
  localStorage.removeItem("_selectedPokedex");
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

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
      expect(screen.getByRole("button", { name: "Choose game version" })).toBeTruthy();
      const toggle = screen.getByRole("button", { name: "Open navigation menu" });
      expect(toggle.getAttribute("aria-expanded")).toBe("false");
      fireEvent.click(toggle);
      const navigation = screen.getByRole("navigation", { name: "Main navigation" });
      expect(within(navigation).queryByText("Game version")).toBeNull();
      expect(within(navigation).queryByText("Pokédex")).toBeNull();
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

  it("closes when browser back is pressed and restores focus", () => {
    renderPage("/");
    const toggle = screen.getByRole("button", { name: "Open navigation menu" });
    const previousHistoryState = window.history.state;
    fireEvent.click(toggle);
    fireEvent.popState(window, { state: previousHistoryState });
    expect(screen.queryByRole("navigation", { name: "Main navigation" })).toBeNull();
    expect(document.activeElement).toBe(toggle);
    window.history.replaceState(previousHistoryState, "", window.location.href);
  });

  it("toggles and persists Pokédex mode in both directions", () => {
    usePokemonStore.getState().setPokedexMode(false);
    renderPage("/");
    fireEvent.click(screen.getByRole("button", { name: "Open navigation menu" }));
    const toggle = screen.getByRole("switch", { name: "toggle pokedex mode" });
    expect(toggle.getAttribute("aria-checked")).toBe("false");

    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-checked")).toBe("false");
    expect(screen.getByRole("dialog").parentElement).toBe(document.body);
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

  it("opens the version dialog outside the header, traps focus and closes with Escape", async () => {
    renderPage("/");
    const toggle = screen.getByRole("button", { name: "Choose game version" });
    fireEvent.click(toggle);
    const dialog = screen.getByRole("dialog", { name: "Game version" });
    const close = within(dialog).getByRole("button", { name: "Close game version selection" });
    expect(dialog.parentElement?.parentElement).toBe(document.body);
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(document.activeElement).toBe(close);
    const last = await within(dialog).findByRole("button", { name: "New Game" });
    fireEvent.keyDown(document, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(last);
    fireEvent.keyDown(document, { key: "Tab" });
    expect(document.activeElement).toBe(close);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: "Game version" })).toBeNull();
    expect(document.activeElement).toBe(toggle);
  });

  it("closes the version dialog from the backdrop", () => {
    renderPage("/");
    const toggle = screen.getByRole("button", { name: "Choose game version" });
    fireEvent.click(toggle);
    const backdrop = screen.getByRole("dialog", { name: "Game version" }).parentElement;
    if (!backdrop) throw new Error("Game version backdrop was not rendered");
    fireEvent.click(backdrop);
    expect(screen.queryByRole("dialog", { name: "Game version" })).toBeNull();
    expect(document.activeElement).toBe(toggle);
  });

  it("closes the version dialog on browser back without leaving the page", async () => {
    renderPage("/types");
    const toggle = screen.getByRole("button", { name: "Choose game version" });
    const previousState = window.history.state;
    const previousUrl = window.location.href;
    fireEvent.click(toggle);
    expect(window.history.state.gameVersionSelectorOpen).toBe(true);

    act(() => window.history.back());
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Game version" })).toBeNull());
    expect(document.activeElement).toBe(toggle);
    expect(window.location.href).toBe(previousUrl);
    expect(window.history.state).toEqual(previousState);
    expect(screen.getByRole("main").textContent).toBe("/types");
  });

  it("keeps the browser router on the current route when closing with Back", async () => {
    const previousUrl = window.location.href;
    const previousState = window.history.state;
    window.history.replaceState(null, "", "/types");
    const router = createBrowserRouter([{ path: "*", element: <TestPage /> }]);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><RouterProvider router={router} /></QueryClientProvider>);
    fireEvent.click(await screen.findByRole("button", { name: "Choose game version" }));
    act(() => window.history.back());
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Game version" })).toBeNull());
    expect(router.state.location.pathname).toBe("/types");
    expect(screen.getByRole("main").textContent).toBe("/types");
    router.dispose();
    window.history.replaceState(previousState, "", previousUrl);
  });

  it.each(["close button", "backdrop", "Escape"])(
    "removes the version dialog history entry when closed with %s",
    (method) => {
      const previousState = window.history.state;
      const back = vi.spyOn(window.history, "back").mockImplementation(() => {});
      renderPage("/");
      fireEvent.click(screen.getByRole("button", { name: "Choose game version" }));
      if (method === "close button") {
        fireEvent.click(screen.getByRole("button", { name: "Close game version selection" }));
      } else if (method === "backdrop") {
        const backdrop = screen.getByRole("dialog", { name: "Game version" }).parentElement;
        if (!backdrop) throw new Error("Game version backdrop was not rendered");
        fireEvent.click(backdrop);
      } else {
        fireEvent.keyDown(document, { key: "Escape" });
      }
      expect(back).toHaveBeenCalledOnce();
      expect(screen.queryByRole("dialog", { name: "Game version" })).toBeNull();
      window.history.replaceState(previousState, "", window.location.href);
    },
  );

  it("saves the selected game version across navigation and can reset it", async () => {
    renderPage("/");
    expect(getVersionGroupsList).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Choose game version" }));
    expect(screen.getByRole("button", { name: "All versions" }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(await screen.findByRole("button", { name: /Red.*Blue/ }));
    expect(screen.getByRole("button", { name: "New Game" })).toBeTruthy();
    expect(localStorage.getItem("_gameVersionGroup")).toBe("red-blue");

    fireEvent.click(screen.getByRole("button", { name: "Close game version selection" }));
    fireEvent.click(screen.getByRole("button", { name: "Open navigation menu" }));
    fireEvent.click(screen.getByRole("link", { name: "Moves" }));
    fireEvent.click(screen.getByRole("button", { name: "Choose game version" }));
    expect(screen.getByRole("button", { name: /Red.*Blue/ }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "All versions" }));
    expect(localStorage.getItem("_gameVersionGroup")).toBe("");
  });

  it("applies version group classes without changing unknown groups or Pokédex buttons", async () => {
    renderPage("/");
    fireEvent.click(screen.getByRole("button", { name: "Choose game version" }));
    const redBlue = await screen.findByRole("button", { name: /Red.*Blue/ });
    const yellow = screen.getByRole("button", { name: "Yellow" });
    const unknown = screen.getByRole("button", { name: "New Game" });
    expect(redBlue.classList.contains("game-version--red-blue")).toBe(true);
    expect(redBlue.classList.contains("game-version--colored")).toBe(true);
    expect(yellow.classList.contains("game-version--yellow")).toBe(true);
    expect(unknown.classList.contains("game-version--colored")).toBe(false);
    expect(screen.getByRole("button", { name: "All versions" }).className).toBe("");
    fireEvent.click(redBlue);
    expect(redBlue.getAttribute("aria-pressed")).toBe("true");
    expect(redBlue.classList.contains("game-version--colored")).toBe(true);
  });

  it("groups versions by generation in generation order and keeps selection working", async () => {
    getVersionGroupsList.mockResolvedValue({
      results: [{ name: "gold-silver" }, { name: "red-blue" }, { name: "crystal" }, { name: "yellow" }],
    });
    getVersionGroupByName.mockImplementation((name: string) => Promise.resolve({
      pokedexes: [{ name: "kanto" }],
      generation: name === "gold-silver" || name === "crystal"
        ? { name: "generation-ii", url: "https://pokeapi.co/api/v2/generation/2/" }
        : generation,
    }));
    renderPage("/");
    fireEvent.click(screen.getByRole("button", { name: "Choose game version" }));
    const first = await screen.findByRole("group", { name: "Generation I" });
    const second = screen.getByRole("group", { name: "Generation II" });
    expect(within(first).getByRole("button", { name: /Red.*Blue/ })).toBeTruthy();
    expect(within(first).getByRole("button", { name: "Yellow" })).toBeTruthy();
    expect(within(second).getByRole("button", { name: /Gold.*Silver/ })).toBeTruthy();
    expect(within(second).getByRole("button", { name: "Crystal" })).toBeTruthy();
    const headings = screen.getAllByRole("heading").map((heading) => heading.textContent);
    expect(headings).toEqual(["Game version", "Generation I", "Generation II"]);
    expect(screen.getByRole("button", { name: "All versions" }).compareDocumentPosition(first) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    fireEvent.click(within(second).getByRole("button", { name: "Crystal" }));
    expect(localStorage.getItem("_gameVersionGroup")).toBe("crystal");
  });

  it("keeps the saved version visible and offers a retry if loading fails", async () => {
    usePokemonStore.getState().setGameVersionGroup("yellow");
    getVersionGroupsList.mockRejectedValueOnce(new Error("Network error"));
    renderPage("/");
    fireEvent.click(screen.getByRole("button", { name: "Choose game version" }));
    expect((await screen.findByRole("alert")).textContent).toContain("Could not load game versions.");
    expect(screen.getByRole("button", { name: "Yellow" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("button", { name: "Yellow" }).classList.contains("game-version--yellow")).toBe(true);
    expect(screen.getByRole("button", { name: "Yellow" }).classList.contains("game-version--colored")).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    await screen.findByRole("button", { name: /Red.*Blue/ });
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByRole("button", { name: "Yellow" }).getAttribute("aria-pressed")).toBe("true");
  });

  it("keeps a saved version that is no longer in the API list without an unavailable message", async () => {
    usePokemonStore.getState().setGameVersionGroup("old-game");
    renderPage("/");
    fireEvent.click(screen.getByRole("button", { name: "Choose game version" }));
    await screen.findByRole("button", { name: /Red.*Blue/ });
    expect(screen.queryByText("Saved game version is unavailable.")).toBeNull();
    expect(screen.getByRole("button", { name: "Old Game" }).getAttribute("aria-pressed")).toBe("true");
  });

  it("loads all Pokédexes and saves a selection", async () => {
    const dexes = [
      { name: "dex-one", names: [{ name: "First Dex", language: { name: "en" } }], pokemon_entries: [{ entry_number: 1 }] },
      { name: "dex-two", names: [], pokemon_entries: [] },
    ];
    getVersionGroupByName.mockResolvedValue({ pokedexes: dexes.map(({ name }) => ({ name })), generation });
    getPokedexByName.mockImplementation((name: string) => Promise.resolve(dexes.find((dex) => dex.name === name)));
    renderPage("/");
    fireEvent.click(screen.getByRole("button", { name: "Choose game version" }));
    fireEvent.click(await screen.findByRole("button", { name: /Red.*Blue/ }));

    await screen.findByRole("button", { name: "First Dex" });
    expect(getVersionGroupByName).toHaveBeenCalledWith("red-blue");
    expect(getVersionGroupByName).toHaveBeenCalledTimes(3);
    expect(getPokedexByName.mock.calls.map(([name]) => name)).toEqual(["dex-one", "dex-two"]);
    expect(usePokemonStore.getState().pokedexes).toEqual(dexes);
    expect(screen.getByRole("button", { name: "First Dex" }).getAttribute("aria-pressed")).toBe("true");
    expect(usePokemonStore.getState().selectedPokedex).toBe("dex-one");
    expect(localStorage.getItem("_selectedPokedex")).toBe("dex-one");
    expect(screen.queryByRole("button", { name: "Select a Pokédex" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Dex Two" }));
    expect(screen.getByRole("button", { name: "Dex Two" }).getAttribute("aria-pressed")).toBe("true");
    expect(usePokemonStore.getState().selectedPokedex).toBe("dex-two");
    expect(localStorage.getItem("_selectedPokedex")).toBe("dex-two");

    fireEvent.click(screen.getByRole("button", { name: "All versions" }));
    expect(usePokemonStore.getState().pokedexes).toEqual([]);
    expect(usePokemonStore.getState().selectedPokedex).toBe("national");
    expect(localStorage.getItem("_selectedPokedex")).toBeNull();
  });

  it("scrolls to multiple Pokédexes after they load without scrolling again on selection", async () => {
    const dexes = [
      { name: "first", names: [], pokemon_entries: [] },
      { name: "second", names: [], pokemon_entries: [] },
    ];
    getVersionGroupByName.mockResolvedValue({ pokedexes: dexes.map(({ name }) => ({ name })), generation });
    getPokedexByName.mockImplementation((name: string) => Promise.resolve(dexes.find((dex) => dex.name === name)));
    renderPage("/");
    fireEvent.click(screen.getByRole("button", { name: "Choose game version" }));
    const content = screen.getByRole("dialog", { name: "Game version" }).querySelector<HTMLDivElement>(".game-version-modal__content");
    if (!content) throw new Error("Game version content was not rendered");
    content.scrollTop = 35;
    vi.spyOn(content, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 100, 100, 100));
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 500, 100, 30));

    fireEvent.click(await screen.findByRole("button", { name: /Red.*Blue/ }));
    await screen.findByRole("button", { name: "First" });
    expect(content.scrollTop).toBe(435);
    content.scrollTop = 200;
    fireEvent.click(screen.getByRole("button", { name: "Second" }));
    expect(content.scrollTop).toBe(200);
    fireEvent.click(screen.getByRole("button", { name: /Red.*Blue/ }));
    expect(content.scrollTop).toBe(600);
  });

  it("waits for the game list before scrolling to a saved version's Pokédexes", async () => {
    const dexes = [
      { name: "first", names: [], pokemon_entries: [] },
      { name: "second", names: [], pokemon_entries: [] },
    ];
    let finishList: (value: { results: { name: string }[] }) => void = () => { throw new Error("Missing request"); };
    getVersionGroupsList.mockReturnValue(new Promise((resolve) => { finishList = resolve; }));
    getVersionGroupByName.mockResolvedValue({ pokedexes: dexes.map(({ name }) => ({ name })), generation });
    getPokedexByName.mockImplementation((name: string) => Promise.resolve(dexes.find((dex) => dex.name === name)));
    usePokemonStore.getState().setGameVersionGroup("red-blue");
    renderPage("/");
    await waitFor(() => expect(usePokemonStore.getState().pokedexes).toEqual(dexes));
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      return new DOMRect(0, this.tagName === "H3" ? 500 : 100, 100, 100);
    });

    fireEvent.click(screen.getByRole("button", { name: "Choose game version" }));
    const content = screen.getByRole("dialog", { name: "Game version" }).querySelector<HTMLDivElement>(".game-version-modal__content");
    if (!content) throw new Error("Game version content was not rendered");
    expect(content.scrollTop).toBe(0);
    await act(async () => finishList({ results: [{ name: "red-blue" }] }));
    await screen.findByRole("button", { name: /Red.*Blue/ });
    await waitFor(() => expect(content.scrollTop).toBe(400));
  });

  it("loads a saved version before opening the menu and selects its only Pokédex", async () => {
    const dex = { name: "kanto", names: [], pokemon_entries: [] };
    usePokemonStore.getState().setGameVersionGroup("yellow");
    getVersionGroupByName.mockResolvedValue({ pokedexes: [{ name: "kanto" }], generation });
    getPokedexByName.mockResolvedValue(dex);
    renderPage("/");
    await waitFor(() => expect(usePokemonStore.getState().pokedexes).toEqual([dex]));
    expect(usePokemonStore.getState().selectedPokedex).toBe("kanto");
    expect(localStorage.getItem("_selectedPokedex")).toBe("kanto");
    fireEvent.click(screen.getByRole("button", { name: "Choose game version" }));
    expect(screen.queryByText(/Pokédex: Kanto/)).toBeNull();
    expect(screen.queryByRole("group", { name: "Pokédex" })).toBeNull();
  });

  it("restores a saved Pokédex after loading its version group", async () => {
    const dexes = [
      { name: "first", names: [], pokemon_entries: [] },
      { name: "second", names: [], pokemon_entries: [] },
    ];
    usePokemonStore.getState().setGameVersionGroup("yellow");
    usePokemonStore.getState().setSelectedPokedex("second");
    getVersionGroupByName.mockResolvedValue({ pokedexes: dexes.map(({ name }) => ({ name })), generation });
    getPokedexByName.mockImplementation((name: string) => Promise.resolve(dexes.find((dex) => dex.name === name)));
    renderPage("/");
    await waitFor(() => expect(usePokemonStore.getState().pokedexes).toEqual(dexes));
    fireEvent.click(screen.getByRole("button", { name: "Choose game version" }));
    expect(screen.getByRole("button", { name: "Second" }).getAttribute("aria-pressed")).toBe("true");
    expect(localStorage.getItem("_selectedPokedex")).toBe("second");
  });

  it("uses the first Pokédex when a saved selection is no longer available", async () => {
    const dexes = [
      { name: "first", names: [], pokemon_entries: [] },
      { name: "second", names: [], pokemon_entries: [] },
    ];
    usePokemonStore.getState().setGameVersionGroup("yellow");
    usePokemonStore.getState().setSelectedPokedex("removed");
    getVersionGroupByName.mockResolvedValue({ pokedexes: dexes.map(({ name }) => ({ name })), generation });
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
      generation,
    }));
    getPokedexByName.mockImplementation((name: string) => name === "old-dex" ? oldRequest : Promise.resolve(dex));
    renderPage("/");
    fireEvent.click(screen.getByRole("button", { name: "Choose game version" }));
    fireEvent.click(await screen.findByRole("button", { name: /Red.*Blue/ }));
    await waitFor(() => expect(getPokedexByName).toHaveBeenCalledWith("old-dex"));
    fireEvent.click(screen.getByRole("button", { name: "Yellow" }));
    await waitFor(() => expect(usePokemonStore.getState().pokedexes).toEqual([dex]));
    await act(async () => finishOld({ name: "old-dex", names: [], pokemon_entries: [] }));
    expect(usePokemonStore.getState().pokedexes).toEqual([dex]);
    expect(usePokemonStore.getState().selectedPokedex).toBe("new-dex");
  });

  it("excludes version groups without Pokédexes", async () => {
    getVersionGroupsList.mockResolvedValue({
      results: [{ name: "red-blue" }, { name: "colosseum" }, { name: "xd" }],
    });
    getVersionGroupByName.mockImplementation((name: string) => Promise.resolve({
      pokedexes: name === "red-blue" ? [{ name: "kanto" }] : [],
      generation,
    }));
    renderPage("/");
    fireEvent.click(screen.getByRole("button", { name: "Choose game version" }));
    await screen.findByRole("button", { name: /Red.*Blue/ });
    expect(screen.queryByRole("button", { name: "Colosseum" })).toBeNull();
    expect(screen.queryByRole("button", { name: "XD" })).toBeNull();
    expect(getPokedexByName).not.toHaveBeenCalled();
  });

  it("keeps a saved version with no Pokédex without displaying a message", async () => {
    usePokemonStore.getState().setGameVersionGroup("colosseum");
    getVersionGroupsList.mockResolvedValue({ results: [{ name: "red-blue" }, { name: "colosseum" }] });
    getVersionGroupByName.mockImplementation((name: string) => Promise.resolve({
      pokedexes: name === "colosseum" ? [] : [{ name: "kanto" }],
      generation,
    }));
    renderPage("/");
    fireEvent.click(screen.getByRole("button", { name: "Choose game version" }));
    await screen.findByRole("button", { name: /Red.*Blue/ });
    expect(screen.queryByText("No Pokédexes are available for this game version.")).toBeNull();
    expect(screen.queryByText(/has no Pokédex/)).toBeNull();
    expect(screen.queryByRole("group", { name: "Pokédex" })).toBeNull();
    expect(screen.getByRole("button", { name: "Colosseum" }).getAttribute("aria-pressed")).toBe("true");
    expect(localStorage.getItem("_gameVersionGroup")).toBe("colosseum");
    expect(usePokemonStore.getState().pokedexes).toEqual([]);
    expect(getPokedexByName).not.toHaveBeenCalled();
  });

  it("reports and retries a failure to load version-group details", async () => {
    getVersionGroupByName.mockRejectedValueOnce(new Error("Network error"));
    renderPage("/");
    fireEvent.click(screen.getByRole("button", { name: "Choose game version" }));
    expect((await screen.findByRole("alert")).textContent).toContain("Could not load game versions.");
    expect(screen.queryByRole("button", { name: /Red.*Blue/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByRole("button", { name: /Red.*Blue/ })).toBeTruthy();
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
