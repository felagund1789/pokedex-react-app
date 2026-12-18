// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import PokemonList from "../components/pokemonList/PokemonList";
import FavoritesPage from "./FavoritesPage";
import PokemonDetailsPage from "./PokemonDetailsPage";
import TypePage from "./TypePage";

const mocks = vi.hoisted(() => ({
  usePokemonList: vi.fn(),
  usePokemonInfo: vi.fn<(slug: string) => { loading?: boolean; error?: Error }>(() => ({})),
  usePokemonStore: vi.fn(),
  reducedMotion: false,
}));
vi.mock("framer-motion", async (importOriginal) => ({
  ...await importOriginal<typeof import("framer-motion")>(),
  useReducedMotion: () => mocks.reducedMotion,
}));
vi.mock("../hooks/usePokemonList", () => ({ default: mocks.usePokemonList }));
vi.mock("../hooks/usePokemonInfo", () => ({ default: mocks.usePokemonInfo }));
vi.mock("../store", () => ({ default: mocks.usePokemonStore }));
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

const currentPokemon = () => {
  const current = document.querySelector<HTMLElement>(
    ".pokemon-details:not(.pokemon-details-preview) [data-testid='current']",
  );
  if (!current) throw new Error("Active Pokémon not found");
  return current;
};

const waitForSwipe = async (slug: string) => {
  await waitFor(() => expect(currentPokemon().textContent).toBe(slug));
  await waitFor(() => {
    const grid = currentPokemon().closest(".pokemon-details") as HTMLElement;
    expect(grid.style.transform).toBe("none");
  });
};

beforeEach(() => {
  Object.defineProperty(window, "innerWidth", { configurable: true, value: 375 });
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  const results = Array.from({ length: 22 }, (_, index) => ({ name: `pokemon-${index}`, url: "" }));
  mocks.usePokemonList.mockReturnValue({ data: { results }, isLoading: false, isFetching: false });
  mocks.usePokemonInfo.mockReturnValue({});
  mocks.usePokemonStore.mockReturnValue({ favorites: new Set(), pokedexMode: false });
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  sessionStorage.clear();
  vi.restoreAllMocks();
  mocks.usePokemonList.mockReset();
  mocks.usePokemonInfo.mockReset();
  mocks.usePokemonStore.mockReset();
  mocks.reducedMotion = false;
});

describe("Pokémon details swiping", () => {
  it("uses the full filtered list beyond the visible cards and returns to the filtered list", async () => {
    renderPages("/pokemon?search=pokemon&type=fire");
    fireEvent.click(screen.getByText("pokemon-19"));
    expect(currentPokemon().textContent).toBe("pokemon-19");
    const details = currentPokemon();
    swipe(details, 200, 80);
    await waitForSwipe("pokemon-20");
    swipe(currentPokemon(), 200, 80);
    await waitForSwipe("pokemon-21");
    swipe(currentPokemon(), 200, 80);
    expect(currentPokemon().textContent).toBe("pokemon-21");
    swipe(currentPokemon(), 80, 200);
    await waitForSwipe("pokemon-20");
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(screen.getByTestId("location").textContent).toBe("/pokemon?search=pokemon&type=fire");
  });

  it("uses the favorites order, including favorites beyond the first page", async () => {
    const favorites = new Set(Array.from({ length: 21 }, (_, index) => `favorite-${index}`));
    mocks.usePokemonStore.mockReturnValue({ favorites });
    renderPages("/favorites");
    fireEvent.click(screen.getByText("favorite-19"));
    swipe(currentPokemon(), 200, 80);
    await waitForSwipe("favorite-20");
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(screen.getByTestId("location").textContent).toBe("/favorites");
  });

  it("uses the type results order", async () => {
    renderPages("/types/fire");
    fireEvent.click(screen.getByText("pokemon-1"));
    swipe(currentPokemon(), 80, 200);
    await waitForSwipe("pokemon-0");
    swipe(currentPokemon(), 80, 200);
    expect(currentPokemon().textContent).toBe("pokemon-0");
  });

  it("ignores short, vertical, cancelled, and child-control gestures", () => {
    renderPages("/pokemon");
    fireEvent.click(screen.getByText("pokemon-1"));
    const current = currentPokemon();
    swipe(current, 200, 150);
    swipe(current, 200, 120, 100, 200);
    const activeGrid = current.closest(".pokemon-details") as HTMLElement;
    swipe(within(activeGrid).getByText("Descriptions"), 200, 80);
    swipe(within(activeGrid).getByText("Moves"), 200, 80);
    fireEvent.touchStart(current, { touches: [{ identifier: 1, clientX: 200, clientY: 100 }] });
    fireEvent.touchCancel(current);
    fireEvent.touchEnd(current, { touches: [], changedTouches: [{ identifier: 1, clientX: 80, clientY: 100 }] });
    fireEvent.touchStart(current, { touches: [{ identifier: 1, clientX: 200, clientY: 100 }] });
    fireEvent.touchMove(current, { touches: [{ identifier: 1 }, { identifier: 2 }] });
    fireEvent.touchEnd(current, { touches: [], changedTouches: [{ identifier: 1, clientX: 80, clientY: 100 }] });
    expect(currentPokemon().textContent).toBe("pokemon-1");
  });

  it("does not navigate on desktop or when opened directly", () => {
    Object.defineProperty(window, "innerWidth", { configurable: true, value: 1024 });
    renderPages("/pokemon");
    fireEvent.click(screen.getByText("pokemon-1"));
    expect(document.querySelector(".pokemon-details-preview")).toBeNull();
    swipe(currentPokemon(), 200, 80);
    expect(currentPokemon().textContent).toBe("pokemon-1");
    cleanup();
    Object.defineProperty(window, "innerWidth", { configurable: true, value: 375 });
    renderPages("/pokemon/pikachu");
    expect(document.querySelector(".pokemon-details-preview")).toBeNull();
    swipe(currentPokemon(), 200, 80);
    expect(currentPokemon().textContent).toBe("pikachu");
  });

  it("follows a horizontal drag and returns to center when it is too short", async () => {
    renderPages("/pokemon");
    fireEvent.click(screen.getByText("pokemon-1"));
    const current = currentPokemon();
    const grid = current.closest(".pokemon-details") as HTMLElement;
    fireEvent.touchStart(current, { touches: [{ identifier: 1, clientX: 200, clientY: 100 }] });
    fireEvent.touchMove(current, { touches: [{ identifier: 1, clientX: 160, clientY: 100 }] });
    await waitFor(() => expect(grid.style.transform).toContain("translateX(-40px)"));
    fireEvent.touchEnd(current, { touches: [], changedTouches: [{ identifier: 1, clientX: 160, clientY: 100 }] });
    await waitForSwipe("pokemon-1");
  });

  it("preloads both neighbors and moves the next preview alongside the active page", async () => {
    renderPages("/pokemon");
    fireEvent.click(screen.getByText("pokemon-1"));
    const current = currentPokemon();
    const grid = current.closest(".pokemon-details") as HTMLElement;
    const previous = document.querySelector<HTMLElement>(".pokemon-details-preview--previous");
    const next = document.querySelector<HTMLElement>(".pokemon-details-preview--next");
    expect(previous?.textContent).toContain("pokemon-0");
    expect(next?.textContent).toContain("pokemon-2");
    expect(previous?.getAttribute("aria-hidden")).toBe("true");
    expect(next?.inert).toBe(true);
    fireEvent.touchStart(current, { touches: [{ identifier: 1, clientX: 250, clientY: 100 }] });
    fireEvent.touchMove(current, { touches: [{ identifier: 1, clientX: 150, clientY: 100 }] });
    await waitFor(() => expect(grid.style.transform).toContain("translateX(-100px)"));
    await waitFor(() => expect(next?.style.transform).toContain("translateX(-100px)"));
    fireEvent.touchEnd(current, { touches: [], changedTouches: [{ identifier: 1, clientX: 150, clientY: 100 }] });
    expect(currentPokemon().textContent).toBe("pokemon-1");
    await waitFor(() => expect(currentPokemon().textContent).toBe("pokemon-2"));
    await waitForSwipe("pokemon-2");
    expect(document.querySelector(".pokemon-details-preview--previous")?.textContent).toContain("pokemon-1");
    expect(document.querySelector(".pokemon-details-preview--next")?.textContent).toContain("pokemon-3");
  });

  it("resists dragging past the start of the list", async () => {
    renderPages("/pokemon");
    fireEvent.click(screen.getByText("pokemon-0"));
    const current = currentPokemon();
    const grid = current.closest(".pokemon-details") as HTMLElement;
    expect(document.querySelector(".pokemon-details-preview--previous")).toBeNull();
    fireEvent.touchStart(current, { touches: [{ identifier: 1, clientX: 80, clientY: 100 }] });
    fireEvent.touchMove(current, { touches: [{ identifier: 1, clientX: 180, clientY: 100 }] });
    await waitFor(() => expect(grid.style.transform).toContain("translateX(20px)"));
    fireEvent.touchEnd(current, { touches: [], changedTouches: [{ identifier: 1, clientX: 180, clientY: 100 }] });
    await waitForSwipe("pokemon-0");
  });

  it("moves the previous preview with a right swipe and restores it on cancellation", async () => {
    renderPages("/pokemon");
    fireEvent.click(screen.getByText("pokemon-1"));
    const current = currentPokemon();
    const previous = document.querySelector<HTMLElement>(".pokemon-details-preview--previous");
    fireEvent.touchStart(current, { touches: [{ identifier: 1, clientX: 80, clientY: 100 }] });
    fireEvent.touchMove(current, { touches: [{ identifier: 1, clientX: 180, clientY: 100 }] });
    await waitFor(() => expect(previous?.style.transform).toContain("translateX(100px)"));
    fireEvent.touchCancel(current);
    await waitForSwipe("pokemon-1");
    await waitFor(() => expect(previous?.style.transform).toBe("none"));
  });

  it("shows loading and errors inside the relevant preview", () => {
    mocks.usePokemonInfo.mockImplementation((slug?: string) => {
      if (slug === "pokemon-0") return { loading: true };
      if (slug === "pokemon-2") return { error: new Error("Network error") };
      return {};
    });
    renderPages("/pokemon");
    fireEvent.click(screen.getByText("pokemon-1"));
    expect(document.querySelector(".pokemon-details-preview--previous")?.textContent).toContain("Loading Pokémon");
    expect(document.querySelector(".pokemon-details-preview--next")?.textContent).toContain("Network error");
    expect(currentPokemon().textContent).toBe("pokemon-1");
  });

  it("navigates immediately without motion when reduced motion is requested", () => {
    mocks.reducedMotion = true;
    renderPages("/pokemon");
    fireEvent.click(screen.getByText("pokemon-1"));
    expect(document.querySelector(".pokemon-details-preview")).toBeNull();
    swipe(currentPokemon(), 200, 80);
    expect(currentPokemon().textContent).toBe("pokemon-2");
  });

  it("does not navigate after leaving during the outgoing transition", async () => {
    renderPages("/pokemon");
    fireEvent.click(screen.getByText("pokemon-1"));
    swipe(currentPokemon(), 200, 80);
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(screen.getByTestId("location").textContent).toBe("/pokemon");
  });
});
