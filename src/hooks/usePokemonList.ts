import { useQuery, useQueryClient } from "@tanstack/react-query";
import { NamedAPIResourceList } from "pokeapi-js-wrapper";
import pokedex from "../services/pokedexService";
import usePokemonStore, { Generation, PokemonTypeName } from "../store";
import { useVersionGroupPokedexes, versionGroupQuery } from "./useVersionGroups";

const ALL_POKEMON_LIMIT = 10000;

const generationLookup: Record<Generation, string> = {
  I: "generation-i",
  II: "generation-ii",
  III: "generation-iii",
  IV: "generation-iv",
  V: "generation-v",
  VI: "generation-vi",
  VII: "generation-vii",
  VIII: "generation-viii",
  IX: "generation-ix",
};

type FilterQuery = {
  search?: string;
  types?: PokemonTypeName[];
  generation?: Generation;
  filterByPokedex?: boolean;
};

const findSpecies = (slug: string, speciesSet: Set<string>) => {
  const slugParts = slug.split("-");
  while (slugParts.length > 0) {
    const name = slugParts.join("-");
    if (speciesSet.has(name)) return name;
    slugParts.pop();
  }

  return undefined;
};

const usePokemonList = ({ search = "", types: selectedTypes = [], generation, filterByPokedex = false }: FilterQuery) => {
  const normalizedSearch = search.toLowerCase().trim();
  const typeKey = [...selectedTypes].sort().join("+") || "all";
  const queryClient = useQueryClient();
  const { gameVersionGroup, selectedPokedex, pokedexes } = usePokemonStore();
  const versionGroup = filterByPokedex ? gameVersionGroup : "";
  const versionPokedexes = useVersionGroupPokedexes(versionGroup);
  const selectedDex = pokedexes.find(({ name }) => name === selectedPokedex);
  const waitingForPokedex = !!versionGroup && !selectedDex;

  const query = useQuery<NamedAPIResourceList, Error>({
    queryKey: ["pokemon-list", normalizedSearch, typeKey, generation ?? "all",
      filterByPokedex ? versionGroup || "national" : null, versionGroup ? selectedPokedex : null],
    enabled: !waitingForPokedex,
    queryFn: async () => {
      const [pokemonList, typeResults, generationData, nationalDex] = await Promise.all([
        pokedex.getPokemonFormsList({
          offset: 0,
          limit: ALL_POKEMON_LIMIT,
        }),
        Promise.all(selectedTypes.map((name) => pokedex.getTypeByName(name))),
        generation
          ? pokedex.getGenerationByName(generationLookup[generation])
          : Promise.resolve(undefined),
        filterByPokedex
          ? queryClient.fetchQuery({
              queryKey: ["pokedex", 1],
              queryFn: () => pokedex.getPokedexByName(1),
              staleTime: 24 * 60 * 60 * 1000,
            })
          : Promise.resolve(undefined),
      ]);

      const typeMembers = typeResults.map(
        (typeData) => new Set(typeData.pokemon.map(({ pokemon }) => pokemon.name))
      );

      const generationSpecies = new Set(
        generationData?.pokemon_species.map(({ name }) => name) ?? []
      );
      const nationalSpecies = new Set(
        nationalDex?.pokemon_entries.map(({ pokemon_species }) => pokemon_species.name) ?? []
      );
      const selectedSpecies = new Map(
        (versionGroup ? selectedDex : nationalDex)?.pokemon_entries.map(
          ({ pokemon_species, entry_number }) => [pokemon_species.name, entry_number]
        ) ?? []
      );

      let matches = pokemonList.results.flatMap((pokemon) => {
        if (normalizedSearch && !pokemon.name.includes(normalizedSearch)) {
          return [];
        }

        if (!typeMembers.every((members) => members.has(pokemon.name))) {
          return [];
        }

        const species = filterByPokedex ? findSpecies(pokemon.name, nationalSpecies) : undefined;
        if (generation && !(filterByPokedex
          ? species && generationSpecies.has(species)
          : findSpecies(pokemon.name, generationSpecies))) {
          return [];
        }

        const order = filterByPokedex ? (species ? selectedSpecies.get(species) : undefined) : 0;
        if (order === undefined) {
          return [];
        }

        return [{ pokemon, order, species }];
      });

      if (versionGroup) {
        const selectedVersion = await queryClient.fetchQuery(versionGroupQuery(versionGroup));
        const forms = await Promise.all(matches.map(async ({ pokemon, species }) => {
          if (pokemon.name === species) return true;

          const form = await queryClient.fetchQuery({
            queryKey: ["pokemon-forms", pokemon.name],
            queryFn: () => pokedex.getPokemonFormByName(pokemon.name),
            staleTime: 24 * 60 * 60 * 1000,
          });
          if (!form.version_group?.name) {
            throw new Error(`No introduction version is available for ${pokemon.name}.`);
          }
          const introduced = await queryClient.fetchQuery(versionGroupQuery(form.version_group.name));
          return introduced.order <= selectedVersion.order;
        }));
        matches = matches.filter((_, index) => forms[index]);
      }

      if (filterByPokedex) matches.sort((a, b) => a.order - b.order);
      const results = matches.map(({ pokemon }) => pokemon);

      return {
        count: results.length,
        next: null,
        previous: null,
        results,
      };
    },
    staleTime: 24 * 60 * 60 * 1000,
  });

  const pokedexError = waitingForPokedex
    ? versionPokedexes.error ?? (versionPokedexes.data?.length === 0
      ? new Error("No Pokédex is available for the selected game version.")
      : null)
    : null;

  return {
    ...query,
    isLoading: query.isLoading || (waitingForPokedex && !pokedexError),
    error: pokedexError ?? query.error,
  };
};

export default usePokemonList;
