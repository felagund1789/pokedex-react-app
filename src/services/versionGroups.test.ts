import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";
import { createVersionGroupAvailabilityChecker } from "./versionGroups";

const api = vi.hoisted(() => ({ getVersionGroupByName: vi.fn() }));
vi.mock("./pokedexService", () => ({ default: api }));

describe("createVersionGroupAvailabilityChecker", () => {
  it("compares version order and queries each group only once, including concurrent checks", async () => {
    const orders: Record<string, number> = { earlier: 1, introduced: 2, later: 3 };
    api.getVersionGroupByName.mockImplementation(async (name: string) => ({ order: orders[name] }));
    const client = new QueryClient();
    const query = vi.spyOn(client, "query");
    const isAvailable = await createVersionGroupAvailabilityChecker(client, "introduced");

    await expect(Promise.all([
      isAvailable("earlier"), isAvailable("earlier"), isAvailable("introduced"), isAvailable("later"),
    ])).resolves.toEqual([true, true, true, false]);
    await expect(isAvailable("earlier")).resolves.toBe(true);
    expect(query).toHaveBeenCalledTimes(3);
    expect(api.getVersionGroupByName).toHaveBeenCalledTimes(3);
  });

  it("propagates failures to load version groups", async () => {
    api.getVersionGroupByName.mockReset().mockImplementation(async (name: string) => {
      if (name === "missing") throw new Error("Version unavailable");
      return { order: 1 };
    });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });

    await expect(createVersionGroupAvailabilityChecker(client, "missing"))
      .rejects.toThrow("Version unavailable");
    const isAvailable = await createVersionGroupAvailabilityChecker(client, "selected");
    await expect(isAvailable("missing"))
      .rejects.toThrow("Version unavailable");
  });
});
