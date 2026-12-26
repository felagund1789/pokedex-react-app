import { useQuery, useQueryClient } from "@tanstack/react-query";
import { evolutionChainQuery } from "../services/evolutionChains";
import usePokemonStore from "../store";
import usePokemonInfo from "./usePokemonInfo";

interface Props {
  slug: string;
}

const useEvolutionChain = ({ slug }: Props) => {
  const { pokemonSpecies } = usePokemonInfo(slug);
  const queryClient = useQueryClient();
  const versionGroup = usePokemonStore((state) => state.gameVersionGroup);
  const url = pokemonSpecies?.evolution_chain?.url ?? "";

  return useQuery({
    ...evolutionChainQuery(queryClient, url, versionGroup),
    enabled: !!url,
  });
};

export default useEvolutionChain;
