import { useEffect, useRef, useState } from "react";
import { gameVersions } from "../../assets/gameVersions";
import usePointerDrag from "../../hooks/usePointerDrag";
import usePokemonDescription from "../../hooks/usePokemonDescription";
import usePokemonInfo from "../../hooks/usePokemonInfo";
import useWheelScroll from "../../hooks/useWheelScroll";
import usePokemonStore from "../../store";
import "./PokemonDescriptionCard.css";

interface Props {
  slug: string;
}

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max);

const PokemonDescriptionCard = ({ slug }: Props) => {
  const { pokemonSpecies } = usePokemonInfo(slug);
  const language = usePokemonStore((state) => state.language);
  const gameVersionGroup = usePokemonStore((state) => state.gameVersionGroup);
  const [activeIndex, setActiveIndex] = useState(0);

  const wrapperRef = useRef<HTMLDivElement>(null);

  const { descriptions, isLoading, error, refetch } = usePokemonDescription({ species: pokemonSpecies });

  useEffect(() => {
    setActiveIndex(0);
  }, [slug, language, gameVersionGroup]);

  const goTo = (index: number) => {
    setActiveIndex(clamp(index, 0, Math.max(descriptions.length - 1, 0)));
  };

  useWheelScroll({
    wrapperRef,
    itemCount: descriptions.length,
    onIndexChange: setActiveIndex,
  });

  const { dragOffset, isDragging, handlePointerDown, handlePointerMove, endDrag } =
    usePointerDrag({
      wrapperRef,
      itemCount: descriptions.length,
      onIndexChange: setActiveIndex,
    });

  return (
    <div
      className="pokemon-description-card"
      ref={wrapperRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
    >
      <div className="pokemon-description-track-wrapper">
        <div
          className="pokemon-description-track"
          style={{
            transform: `translateX(calc(-${activeIndex * 100}% + ${dragOffset}px))`,
            transition: isDragging ? "none" : undefined,
          }}
        >
          {descriptions.map((description, index) => (
            <div key={`${description.version}-${index}`} className="pokemon-description-slide">
              <small>{gameVersions[description.version] ?? description.version}</small>
              <p>{description.text}</p>
            </div>
          ))}
        </div>
      </div>
      {gameVersionGroup && isLoading && <p role="status">Loading descriptions...</p>}
      {error && <p role="alert">Could not load game version. <button type="button" onClick={() => void refetch()}>Retry</button></p>}
      {gameVersionGroup && pokemonSpecies && !isLoading && !error && descriptions.length === 0 && (
        <p>No description available for this game and language.</p>
      )}
      {descriptions.length > 1 && (
        <div
          className="pokemon-description-dots"
          onPointerDown={(event) => event.stopPropagation()}
        >
          {descriptions.map((_, index) => (
            <button
              key={index}
              type="button"
              className={`pokemon-description-dot ${index === activeIndex ? "active" : ""}`}
              aria-label={`Show description ${index + 1}`}
              onClick={() => goTo(index)}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export default PokemonDescriptionCard;
