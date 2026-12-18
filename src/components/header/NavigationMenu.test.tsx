// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import usePokemonStore from "../../store";
import MainHeader from "./MainHeader";
import PageHeader from "./PageHeader";

vi.mock("../../hooks/useTheme", () => ({
  default: () => ({ theme: "light", toggleTheme: vi.fn() }),
}));

const getVersionGroupsList = vi.hoisted(() => vi.fn());
vi.mock("../../services/pokedexService", () => ({
  default: { getVersionGroupsList },
}));

beforeEach(() => {
  getVersionGroupsList.mockReset().mockResolvedValue({
    results: [{ name: "red-blue" }, { name: "yellow" }, { name: "new-game" }],
  });
  usePokemonStore.getState().setGameVersionGroup("");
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
