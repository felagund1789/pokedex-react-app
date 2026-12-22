// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  localStorage.removeItem("_gameVersionGroup");
  localStorage.removeItem("_selectedPokedex");
  vi.resetModules();
});

describe("game version preference", () => {
  it("defaults to all versions and restores a saved selection on startup", async () => {
    localStorage.removeItem("_gameVersionGroup");
    const { default: initialStore } = await import("./store");
    expect(initialStore.getState().gameVersionGroup).toBe("");
    initialStore.getState().setGameVersionGroup("gold-silver");

    vi.resetModules();
    const { default: restoredStore } = await import("./store");
    expect(restoredStore.getState().gameVersionGroup).toBe("gold-silver");
  });

  it("restores the selected Pokédex and clears it when the version group changes", async () => {
    localStorage.setItem("_gameVersionGroup", "gold-silver");
    localStorage.setItem("_selectedPokedex", "johto");
    const { default: store } = await import("./store");
    expect(store.getState().selectedPokedex).toBe("johto");
    store.getState().setGameVersionGroup("crystal");
    expect(store.getState().selectedPokedex).toBe("national");
    expect(localStorage.getItem("_selectedPokedex")).toBeNull();
  });
});
