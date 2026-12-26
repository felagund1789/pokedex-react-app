import { PokemonSpecies } from "pokeapi-js-wrapper";
import usePokemonStore from "../store";
import { useVersionGroup } from "./useVersionGroups";

interface Props {
  species?: PokemonSpecies;
}

const sanitizeFlavorText = (flavorText: string): string => {
  return flavorText
    .replace(/­\n/g, "")
    .replace(/’/g, "'")
    .replace(/[\n\f]/g, " ");
};

const usePokemonDescription = ({ species }: Props) => {
  const language = usePokemonStore((state) => state.language);
  const gameVersionGroup = usePokemonStore((state) => state.gameVersionGroup);
  const { data: versionGroup, isLoading, error, refetch } = useVersionGroup(gameVersionGroup);

  const descriptions = species?.flavor_text_entries
    ?.filter((entry) =>
      entry.language.name === language &&
      (!gameVersionGroup || versionGroup?.versions.some((version) => version.name === entry.version.name))
    )
    .map((entry) => ({
      version: entry.version.name,
      text: sanitizeFlavorText(entry.flavor_text),
    })) ?? [];

  return { descriptions, isLoading, error, refetch };
};

export default usePokemonDescription;
