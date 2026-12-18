// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  localStorage.removeItem("_gameVersionGroup");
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
});
