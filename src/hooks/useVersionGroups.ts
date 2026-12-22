import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import pokedex from "../services/pokedexService";
import usePokemonStore from "../store";

export const versionGroupQuery = (name: string) => ({
  queryKey: ["version-group", name],
  queryFn: () => pokedex.getVersionGroupByName(name),
  staleTime: 24 * 60 * 60 * 1000,
});

export const useVersionGroup = (name: string) =>
  useQuery({ ...versionGroupQuery(name), enabled: !!name });

export const useVersionGroupPokedexQuery = (gameVersionGroup: string) => {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: ["version-group-pokedexes", gameVersionGroup],
    queryFn: async () => {
      const versionGroup = await queryClient.fetchQuery(versionGroupQuery(gameVersionGroup));
      return Promise.all(versionGroup.pokedexes.map(({ name }) => pokedex.getPokedexByName(name)));
    },
    enabled: !!gameVersionGroup,
    staleTime: 24 * 60 * 60 * 1000,
  });
};

export const useVersionGroupPokedexes = (gameVersionGroup: string) => {
  const setPokedexes = usePokemonStore((state) => state.setPokedexes);
  const query = useVersionGroupPokedexQuery(gameVersionGroup);
  useEffect(() => {
    if (query.data) setPokedexes(gameVersionGroup, query.data);
  }, [gameVersionGroup, query.data, setPokedexes]);

  return query;
};

const useVersionGroups = (enabled: boolean) => {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: ["version-groups"],
    queryFn: async () => {
      const list = await pokedex.getVersionGroupsList({ offset: 0, limit: 10000 });
      const groups = await Promise.all(list.results.map(({ name }) =>
        queryClient.query(versionGroupQuery(name))
      ));
      return {
        all: list.results,
        available: list.results.filter((_, index) => groups[index].pokedexes.length > 0),
      };
    },
    enabled,
    staleTime: 24 * 60 * 60 * 1000,
  });
};

export default useVersionGroups;
