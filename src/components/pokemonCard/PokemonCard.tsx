import { useState } from "react";
import usePokemonColor from "../../hooks/usePokemonColor";
import usePokemonInfo from "../../hooks/usePokemonInfo";
import usePokemonStore from "../../store";
import { isCaught, setCaught } from "../../utils/checklist";
import { isFavorite, setFavorite as saveFavorite } from "../../utils/favorites";
import Generation from "../generation/Generation";
import PokemonNumber from "../PokemonNumber";
import PokemonSpeciesDesignation from "../pokemonSpeciesDesignation/PokemonSpeciesDesignation";
import PokemonType from "../pokemonType/PokemonType";
import "./PokemonCard.css";

interface PokemonCardProps {
  slug: string;
  onClick?: () => void;
}

const PokemonCard = ({ slug, onClick }: PokemonCardProps) => {
  const [favorite, setFavorite] = useState(() => isFavorite(slug));
  const [caught, setCaughtState] = useState(() => isCaught(slug));
  const { pokedexMode } = usePokemonStore();

  const {
    pokedexNumber,
    pokemonName,
    pokemonFormName,
    pokemonForm,
    pokemonSpecies,
    types,
    artworkURL,
    loading,
    error,
  } = usePokemonInfo(slug);

  const color = usePokemonColor({ slug });

  if (error) {
    return <div className="pokemon-card">Error loading {slug}: {error.message}</div>;
  }

  return (
    <div
      className="pokemon-card"
      style={color ? { backgroundColor: color } : undefined}
      onClick={onClick}
    >
      {pokedexMode && (
        <button
        className="pokemon-card-caught"
        type="button"
        aria-label={caught ? "Mark as not caught" : "Mark as caught"}
        title={caught ? "Mark as not caught" : "Mark as caught"}
        onClick={(e) => {
          e.stopPropagation();
          setCaught(slug, !caught);
          setCaughtState(!caught);
        }}
      >
        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          {caught && <path d="M3 12a9 9 0 0 1 18 0H3Z" fill="red"></path>}
          <circle cx="12" cy="12" r="10"></circle>
          <path d="M3 12h18"></path>
          <circle cx="12" cy="12" r="3" fill="currentColor"></circle>
        </svg>
      </button>
      )}
      <button
        className="pokemon-card-favorite"
        type="button"
        aria-label={favorite ? "Remove from favorites" : "Add to favorites"}
        title={favorite ? "Remove from favorites" : "Add to favorites"}
        onClick={(e) => {
          e.stopPropagation();
          saveFavorite(slug, !favorite);
          setFavorite(!favorite);
        }}
      >
        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill={favorite ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"></path>
        </svg>
      </button>
      <div className="pokemon-card-info">
        {pokemonSpecies?.generation && (
          <Generation>{pokemonSpecies?.generation?.name.replace("generation-", "").toUpperCase() || ""}</Generation>
        )}
        <div className="pokemon-title">
          <div className="types">
            {types?.map((pokemonType, index) => {
              return <PokemonType key={index}>{pokemonType}</PokemonType>;
            })}
          </div>
          <h2>
            {pokemonFormName && pokemonFormName?.trim().length > 0
              ? pokemonFormName
              : pokemonName}
            <PokemonSpeciesDesignation species={pokemonSpecies} form={pokemonForm} />
          </h2>
        </div>
      </div>
      <div className="pokemon-image-background">
        <PokemonNumber>{pokedexNumber}</PokemonNumber>
        {loading && <div className="image"></div>}
        {!loading && (
          <img
            className={`image ${caught ? "" : "uncaught"} ${pokedexMode ? "pokedex-mode" : ""}`}
            src={artworkURL}
            alt={pokemonName}
          />
        )}
      </div>
    </div>
  );
};

export default PokemonCard;
