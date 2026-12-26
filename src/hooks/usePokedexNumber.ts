import usePokemonStore from "../store";
import usePokemonSpecies from "./usePokemonSpecies";

interface Props {
  slug: string;
}

const usePokedexNumber = ({ slug }: Props) => {
  const selectedPokedex = usePokemonStore((state) => state.selectedPokedex);
  const { data } = usePokemonSpecies({ slug });

  return data?.pokedex_numbers.find((number) => number.pokedex.name === selectedPokedex)
    ?.entry_number;
};

export default usePokedexNumber;
