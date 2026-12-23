import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { Generation, Pokemon, PokemonHabitat, PokemonSpecies } from "pokeapi-js-wrapper";
import { useMemo } from "react";
import pokedex from "../services/pokedexService";
import { compareGenerations, versionGroupQuery } from "../services/versionGroups";
import usePokemonStore, { type PokemonInfo } from "../store";

type PokemonWithCries = Pokemon & {
  cries?: { latest: string | null; legacy: string | null };
};

type PokemonTypeEntry = { slot: number; type: { name: string } };

const selectTypesBySlot = (
  currentTypes: PokemonTypeEntry[] | undefined,
  pastTypes?: PokemonTypeEntry[],
) => {
  const typesBySlot = new Map(currentTypes?.map(({ slot, type }) => [slot, type.name]) ?? []);
  if (pastTypes) {
    const pastSlots = new Set(pastTypes.map(({ slot }) => slot));
    for (const slot of typesBySlot.keys()) {
      if (!pastSlots.has(slot)) typesBySlot.delete(slot);
    }
    for (const { slot, type } of pastTypes) {
      typesBySlot.set(slot, type.name);
    }
  }
  return Array.from(typesBySlot)
    .sort(([firstSlot], [secondSlot]) => firstSlot - secondSlot)
    .map(([, name]) => name);
};

const usePokemonInfo = (slug: string) => {
  const queryClient = useQueryClient();
  const language = usePokemonStore((state) => state.language);
  const gameVersionGroup = usePokemonStore((state) => state.gameVersionGroup);
  const cachedInfo = usePokemonStore((state) => state.pokemonMap.get(slug));
  const { data: versionGroup, error: versionGroupError } = useQuery({
    ...versionGroupQuery(gameVersionGroup),
    enabled: Boolean(gameVersionGroup),
  });

  const { data, isPending, error } = useQuery<PokemonInfo, Error>({
    queryKey: ["pokemon-info", slug],
    initialData: cachedInfo,
    staleTime: Infinity,
    enabled: !!slug,
    queryFn: async () => {
      const cached = usePokemonStore.getState().getPokemonInfo(slug);
      if (cached) return cached;

      const pokemonForm = await pokedex.getPokemonFormByName(slug);
      const pokemon = await queryClient.query<PokemonWithCries>({
        queryKey: ["pokemon", pokemonForm.pokemon.name],
        queryFn: () => pokedex.getPokemonByName(pokemonForm.pokemon.name),
        staleTime: Infinity,
        retry: false,
      });
      const pokemonSpecies = await queryClient.query<PokemonSpecies>({
        queryKey: ["pokemon-species", pokemon.species.name],
        queryFn: () => pokedex.getPokemonSpeciesByName(pokemon.species.name),
        staleTime: Infinity,
        retry: false,
      });
      const habitat = pokemonSpecies.habitat && await queryClient.query<PokemonHabitat>({
        queryKey: ["pokemon-habitat", pokemonSpecies.habitat?.name],
        queryFn: () => pokedex.getPokemonHabitatByName(pokemonSpecies.habitat?.name || ""),
        staleTime: Infinity,
        retry: false,
      }) || undefined;
      const generation = await queryClient.query<Generation>({
        queryKey: ["generation", pokemonSpecies.generation?.name],
        queryFn: () => pokedex.getGenerationByName(pokemonSpecies.generation?.name || ""),
        staleTime: Infinity,
        retry: false,
      });
      const habitatName = habitat?.names.find((n) => n.language.name === language)?.name;
      const generationName = generation?.names.find((n) => n.language.name === language)?.name;
      const info = { pokemonForm, pokemon, pokemonSpecies, habitat: habitatName, generation: generationName };
      usePokemonStore.getState().addPokemonInfo(slug, info);
      return info;
    },
  });

  const pokemonForm = data?.pokemonForm;
  const pokemon: PokemonWithCries | undefined = data?.pokemon;
  const pokemonSpecies = data?.pokemonSpecies;
  const habitat = data?.habitat;
  const generation = data?.generation;
  const types = useMemo(
    () => {
      const selectedGeneration = versionGroup?.generation.name;
      const pastTypes = selectedGeneration
        ? pokemon?.past_types?.filter(({ generation }) => {
          const comparison = compareGenerations(generation.name, selectedGeneration);
          return comparison !== undefined && comparison >= 0;
        }).sort((first, second) =>
          compareGenerations(first.generation.name, second.generation.name) ?? 0
        )[0]
        : undefined;
      return selectTypesBySlot(pokemonForm?.types, pastTypes?.types);
    },
    [pokemon, pokemonForm, versionGroup],
  );

  return {
    pokemonForm,
    pokemon,
    pokemonSpecies,
    pokemonName: pokemonSpecies?.names.find((n) => n.language.name === language)?.name,
    pokemonFormName: pokemonForm?.names.find((n) => n.language.name === language)?.name,
    pokemonGenera: pokemonSpecies?.genera.find((g) => g.language.name === language)?.genus,
    habitat: habitat,
    generation: generation,
    types,
    artworkURL: pokemonForm?.sprites.other["official-artwork"].front_default ||
      pokemon?.sprites.other["official-artwork"].front_default,
    loading: isPending,
    error: error ?? versionGroupError,
  };
};

export default usePokemonInfo;
