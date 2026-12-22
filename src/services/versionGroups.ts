import { QueryClient } from "@tanstack/react-query";
import pokedex from "./pokedexService";

export const versionGroupQuery = (name: string) => ({
  queryKey: ["version-group", name],
  queryFn: () => pokedex.getVersionGroupByName(name),
  staleTime: 24 * 60 * 60 * 1000,
});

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
