// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import PokemonList from "../components/pokemonList/PokemonList";
import FavoritesPage from "./FavoritesPage";
import PokemonDetailsPage from "./PokemonDetailsPage";
import TypePage from "./TypePage";

const mocks = vi.hoisted(() => ({ usePokemonList: vi.fn() }));
vi.mock("../hooks/usePokemonList", () => ({ default: mocks.usePokemonList }));
vi.mock("../hooks/usePokemonInfo", () => ({ default: () => ({}) }));
vi.mock("../hooks/usePokemonColor", () => ({ default: () => undefined }));
vi.mock("../hooks/useMasonryGrid", () => ({ default: () => {} }));
vi.mock("../components/header/PageHeader", () => ({ default: () => <header /> }));
vi.mock("../components/searchInput/SearchInput", () => ({ default: () => null }));
vi.mock("../components/pokemonCard/PokemonCard", () => ({
  default: ({ slug, onClick }: { slug: string; onClick: () => void }) => (
    <div onClick={onClick}>{slug}</div>
  ),
}));
vi.mock("../components/pokemonInfoHeaderCard/PokemonInfoHeaderCard", () => ({
  default: ({ slug }: { slug: string }) => <div data-testid="current">{slug}</div>,
}));
vi.mock("../components/pokemonDescriptionCard/PokemonDescriptionCard", () => ({
  default: () => <div className="pokemon-description-card">Descriptions</div>,
}));
vi.mock("../components/pokemonMoves/PokemonMoves", () => ({
  default: () => <div className="moves-table-container">Moves</div>,
}));
vi.mock("../components/typeCard/TypeCard", () => ({
  default: () => null,
  TypeMatchups: () => null,
}));
vi.mock("../components/PokemonStatsCard", () => ({ default: () => null }));
vi.mock("../components/abilitiesCard/AbilitiesCard", () => ({ default: () => null }));
vi.mock("../components/evolutionChain/EvolutionChain", () => ({ default: () => null }));
vi.mock("../components/otherForms/OtherForms", () => ({ default: () => null }));
vi.mock("../components/pokemonBreeding/PokemonBreedingCard", () => ({ default: () => null }));
vi.mock("../components/pokemonInfoDetailsCard/PokemonInfoDetailsCard", () => ({ default: () => null }));

const Navigation = () => {
  const navigate = useNavigate();
  const location = useLocation();
  return (
    <>
      <button onClick={() => navigate(-1)}>Back</button>
      <div data-testid="location">{location.pathname + location.search}</div>
    </>
  );
};

const renderPages = (path: string) => render(
  <MemoryRouter initialEntries={[path]}>
    <Navigation />
    <Routes>
      <Route path="/pokemon" element={<PokemonList />} />
      <Route path="/favorites" element={<FavoritesPage />} />
      <Route path="/types/:type" element={<TypePage />} />
      <Route path="/pokemon/:name" element={<PokemonDetailsPage />} />
    </Routes>
  </MemoryRouter>,
);

const swipe = (element: Element, startX: number, endX: number, startY = 100, endY = 100) => {
  const start = { identifier: 1, clientX: startX, clientY: startY };
  const end = { identifier: 1, clientX: endX, clientY: endY };
  fireEvent.touchStart(element, { touches: [start] });
  fireEvent.touchEnd(element, { touches: [], changedTouches: [end] });
};

beforeEach(() => {
  Object.defineProperty(window, "innerWidth", { configurable: true, value: 375 });
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  const results = Array.from({ length: 22 }, (_, index) => ({ name: `pokemon-${index}`, url: "" }));
  mocks.usePokemonList.mockReturnValue({ data: { results }, isLoading: false, isFetching: false });
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  sessionStorage.clear();
  vi.restoreAllMocks();
  mocks.usePokemonList.mockReset();
});

describe("Pokémon details swiping", () => {
  it("uses the full filtered list beyond the visible cards and returns to the filtered list", () => {
    renderPages("/pokemon?search=pokemon&type=fire");
    fireEvent.click(screen.getByText("pokemon-19"));
    expect(screen.getByTestId("current").textContent).toBe("pokemon-19");
    const details = screen.getByTestId("current");
    swipe(details, 200, 80);
    expect(screen.getByTestId("current").textContent).toBe("pokemon-20");
    swipe(screen.getByTestId("current"), 200, 80);
    expect(screen.getByTestId("current").textContent).toBe("pokemon-21");
    swipe(screen.getByTestId("current"), 200, 80);
    expect(screen.getByTestId("current").textContent).toBe("pokemon-21");
    swipe(screen.getByTestId("current"), 80, 200);
    expect(screen.getByTestId("current").textContent).toBe("pokemon-20");
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(screen.getByTestId("location").textContent).toBe("/pokemon?search=pokemon&type=fire");
  });

  it("uses the favorites order, including favorites beyond the first page", () => {
    const favorites = Array.from({ length: 21 }, (_, index) => `favorite-${index}`);
    localStorage.setItem("favorites", JSON.stringify(favorites));
    renderPages("/favorites");
    fireEvent.click(screen.getByText("favorite-19"));
    swipe(screen.getByTestId("current"), 200, 80);
    expect(screen.getByTestId("current").textContent).toBe("favorite-20");
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(screen.getByTestId("location").textContent).toBe("/favorites");
  });

  it("uses the type results order", () => {
    renderPages("/types/fire");
    fireEvent.click(screen.getByText("pokemon-1"));
    swipe(screen.getByTestId("current"), 80, 200);
    expect(screen.getByTestId("current").textContent).toBe("pokemon-0");
    swipe(screen.getByTestId("current"), 80, 200);
    expect(screen.getByTestId("current").textContent).toBe("pokemon-0");
  });

  it("ignores short, vertical, cancelled, and child-control gestures", () => {
    renderPages("/pokemon");
    fireEvent.click(screen.getByText("pokemon-1"));
    const current = screen.getByTestId("current");
    swipe(current, 200, 150);
    swipe(current, 200, 120, 100, 200);
    swipe(screen.getByText("Descriptions"), 200, 80);
    swipe(screen.getByText("Moves"), 200, 80);
    fireEvent.touchStart(current, { touches: [{ identifier: 1, clientX: 200, clientY: 100 }] });
    fireEvent.touchCancel(current);
    fireEvent.touchEnd(current, { touches: [], changedTouches: [{ identifier: 1, clientX: 80, clientY: 100 }] });
    fireEvent.touchStart(current, { touches: [{ identifier: 1, clientX: 200, clientY: 100 }] });
    fireEvent.touchMove(current, { touches: [{ identifier: 1 }, { identifier: 2 }] });
    fireEvent.touchEnd(current, { touches: [], changedTouches: [{ identifier: 1, clientX: 80, clientY: 100 }] });
    expect(screen.getByTestId("current").textContent).toBe("pokemon-1");
  });

  it("does not navigate on desktop or when opened directly", () => {
    Object.defineProperty(window, "innerWidth", { configurable: true, value: 1024 });
    renderPages("/pokemon");
    fireEvent.click(screen.getByText("pokemon-1"));
    swipe(screen.getByTestId("current"), 200, 80);
    expect(screen.getByTestId("current").textContent).toBe("pokemon-1");
    cleanup();
    Object.defineProperty(window, "innerWidth", { configurable: true, value: 375 });
    renderPages("/pokemon/pikachu");
    swipe(screen.getByTestId("current"), 200, 80);
    expect(screen.getByTestId("current").textContent).toBe("pikachu");
  });
});
