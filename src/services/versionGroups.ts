import { QueryClient } from "@tanstack/react-query";
import { generations } from "../utils/generations";
import pokedex from "./pokedexService";

export const versionGroupQuery = (name: string) => ({
  queryKey: ["version-group", name],
  queryFn: () => pokedex.getVersionGroupByName(name),
  staleTime: 24 * 60 * 60 * 1000,
});

export const compareGenerations = (first: string, second: string): number | undefined => {
  const order = (name: string) =>
    generations.findIndex((generation) => name === `generation-${generation.toLowerCase()}`);
  const firstOrder = order(first);
  const secondOrder = order(second);
  return firstOrder < 0 || secondOrder < 0 ? undefined : firstOrder - secondOrder;
};

export const createVersionGroupAvailabilityChecker = async (
  queryClient: QueryClient,
  selected: string,
) => {
  const selectedGroup = await queryClient.query(versionGroupQuery(selected));
  const availability = new Map<string, Promise<boolean>>([
    [selected, Promise.resolve(selectedGroup.order <= selectedGroup.order)],
  ]);

  return (introduced: string) => {
    let result = availability.get(introduced);
    if (!result) {
      result = queryClient.query(versionGroupQuery(introduced))
        .then((group) => group.order <= selectedGroup.order);
      availability.set(introduced, result);
    }
    return result;
  };
};
