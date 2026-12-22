import { QueryClient } from "@tanstack/react-query";
import type { Chain, ChainEvolvesTo, EvolutionChain } from "pokeapi-js-wrapper";
import { defaultPokemonFormQuery } from "./defaultPokemonForm";
import pokedex from "./pokedexService";
import { createVersionGroupAvailabilityChecker } from "./versionGroups";

const staleTime = 24 * 60 * 60 * 1000;

export const evolutionChainQuery = (queryClient: QueryClient, url: string, versionGroup: string) => ({
  queryKey: ["filtered-evolution-chain", url, versionGroup],
  queryFn: async (): Promise<{ roots: Chain[] }> => {
    const chain = await queryClient.query<EvolutionChain>({
      queryKey: ["evolution-chain", url],
      queryFn: () => pokedex.resource(url),
      staleTime,
    });
    if (!versionGroup) return { roots: [chain.chain] };

    const isAvailable = await createVersionGroupAvailabilityChecker(queryClient, versionGroup);
    const filteredChain = structuredClone(chain);
    const filterNode = async (node: ChainEvolvesTo): Promise<boolean> => {
      const available = await Promise.all(node.evolution_details.map((detail) =>
        detail.version_group?.name ? isAvailable(detail.version_group.name) : true,
      ));
      const hadDetails = node.evolution_details.length > 0;
      node.evolution_details = node.evolution_details.filter((_, index) => available[index]);
      if (hadDetails && !node.evolution_details.length) return false;

      const children = await Promise.all(node.evolves_to.map(filterNode));
      node.evolves_to = node.evolves_to.filter((_, index) => children[index]);
      return true;
    };

    const findRoots = async (node: Chain): Promise<Chain[]> => {
      const form = await queryClient.query(defaultPokemonFormQuery(queryClient, node.species));
      if (!form.version_group?.name) {
        throw new Error(`No introduction version is available for ${form.name}.`);
      }
      if (!await isAvailable(form.version_group.name)) {
        return (await Promise.all(node.evolves_to.map(findRoots))).flat();
      }
      const children = await Promise.all(node.evolves_to.map(filterNode));
      node.evolves_to = node.evolves_to.filter((_, index) => children[index]);
      return [node];
    };

    return { roots: await findRoots(filteredChain.chain) };
  },
  staleTime,
});
