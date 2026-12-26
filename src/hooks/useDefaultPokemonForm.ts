import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { NamedAPIResource } from "pokeapi-js-wrapper";
import { defaultPokemonFormQuery } from "../services/defaultPokemonForm";

const useDefaultPokemonForm = (species: NamedAPIResource, enabled: boolean) => {
  const queryClient = useQueryClient();

  return useQuery({
    ...defaultPokemonFormQuery(queryClient, species),
    enabled,
    select: (form) => form.name,
  });
};

export default useDefaultPokemonForm;
