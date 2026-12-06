// @vitest-environment jsdom
import { act, cleanup, fireEvent, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import usePokemonColor from "./usePokemonColor";

const mocks = vi.hoisted(() => ({
  artwork: {} as Record<string, string | undefined>,
  getColorSync: vi.fn(),
  getPaletteSync: vi.fn(),
}));

vi.mock("./usePokemonInfo", () => ({
  default: (slug: string) => ({
    pokemonForm: mocks.artwork[slug]
      ? { sprites: { other: { "official-artwork": { front_default: mocks.artwork[slug] } } } }
      : undefined,
  }),
}));
vi.mock("colorthief", () => ({
  getColorSync: mocks.getColorSync,
  getPaletteSync: mocks.getPaletteSync,
}));

afterEach(() => {
  cleanup();
  localStorage.clear();
  mocks.artwork = {};
  vi.resetAllMocks();
  vi.restoreAllMocks();
});

describe("usePokemonColor", () => {
  it("applies cached colors before paint on mount and artwork changes", () => {
    mocks.artwork = { first: "first-artwork", second: "second-artwork" };
    localStorage.setItem("first-artwork", "#123456");
    localStorage.setItem("second-artwork", "#abcdef");
    const hook = renderHook(({ slug }) => usePokemonColor({ slug }), {
      initialProps: { slug: "first" },
    });
    expect(hook.result.current).toBe("#123456");
    hook.rerender({ slug: "second" });
    expect(hook.result.current).toBe("#abcdef");
    hook.unmount();
    const reopened = renderHook(() => usePokemonColor({ slug: "second" }));
    expect(reopened.result.current).toBe("#abcdef");
  });

  it("does not display the previous color while new artwork is unavailable or loading", () => {
    mocks.artwork = { first: "first-artwork", second: "second-artwork" };
    localStorage.setItem("first-artwork", "#123456");
    const hook = renderHook(({ slug }) => usePokemonColor({ slug }), {
      initialProps: { slug: "first" },
    });
    expect(hook.result.current).toBe("#123456");
    hook.rerender({ slug: "missing" });
    expect(hook.result.current).toBeNull();
    hook.rerender({ slug: "second" });
    expect(hook.result.current).toBeNull();
    expect(localStorage.getItem("undefined")).toBeNull();
  });

  it("ignores late image loads from an old artwork and caches the current color", () => {
    mocks.artwork = { first: "first-artwork", second: "second-artwork" };
    const images: HTMLImageElement[] = [];
    const createElement = document.createElement.bind(document);
    vi.spyOn(document, "createElement").mockImplementation((tagName, options) => {
      const element = createElement(tagName, options);
      if (tagName === "img") images.push(element as HTMLImageElement);
      return element;
    });
    mocks.getColorSync.mockReturnValue({ rgb: () => ({ r: 100, g: 100, b: 100 }), hex: () => "#abcdef" });
    mocks.getPaletteSync.mockReturnValue([]);

    const hook = renderHook(({ slug }) => usePokemonColor({ slug }), {
      initialProps: { slug: "first" },
    });
    hook.rerender({ slug: "second" });
    expect(images).toHaveLength(2);
    act(() => fireEvent.load(images[0]));
    expect(hook.result.current).toBeNull();
    expect(localStorage.getItem("first-artwork")).toBeNull();
    act(() => fireEvent.load(images[1]));
    expect(hook.result.current).toBe("#abcdef");
    expect(localStorage.getItem("second-artwork")).toBe("#abcdef");
  });

  it("updates after loading another artwork with the same extracted color", () => {
    mocks.artwork = { first: "first-artwork", second: "second-artwork" };
    const images: HTMLImageElement[] = [];
    const createElement = document.createElement.bind(document);
    vi.spyOn(document, "createElement").mockImplementation((tagName, options) => {
      const element = createElement(tagName, options);
      if (tagName === "img") images.push(element as HTMLImageElement);
      return element;
    });
    mocks.getColorSync.mockReturnValue({ rgb: () => ({ r: 100, g: 100, b: 100 }), hex: () => "#abcdef" });
    mocks.getPaletteSync.mockReturnValue([]);
    const hook = renderHook(({ slug }) => usePokemonColor({ slug }), {
      initialProps: { slug: "first" },
    });
    act(() => fireEvent.load(images[0]));
    expect(hook.result.current).toBe("#abcdef");
    hook.rerender({ slug: "second" });
    expect(hook.result.current).toBeNull();
    act(() => fireEvent.load(images[1]));
    expect(hook.result.current).toBe("#abcdef");
  });
});
