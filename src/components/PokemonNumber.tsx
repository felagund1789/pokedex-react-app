import type { PokemonSpecies } from "pokeapi-js-wrapper";
import usePokemonStore from "../store";
import "./PokemonNumber.css";

interface PokemonNumberProps {
  species?: PokemonSpecies;
}

const PokemonNumber = ({ species }: PokemonNumberProps) => {
  const gameVersionGroup = usePokemonStore((state) => state.gameVersionGroup);
  const selectedPokedex = usePokemonStore((state) => state.selectedPokedex);

  if (!species) return null;

  const numbers = species.pokedex_numbers;
  const selectedNumber = numbers.find(({ pokedex }) =>
    pokedex.name === (gameVersionGroup ? selectedPokedex : "national"))?.entry_number;
  const nationalNumber = numbers.find(({ pokedex }) => pokedex.name === "national")?.entry_number;
  const number = selectedNumber ?? nationalNumber;

  if (number === undefined) {
    return <div className="pokemon-number pokemon-number--status">Pokédex number unavailable.</div>;
  }

  return (
    <h3 className="pokemon-number">
      {selectedNumber === undefined && <span className="pokemon-number__label">National </span>}
      #{number.toString().padStart(3, "0")}
    </h3>
  );
};

export default PokemonNumber;
