import { motion } from "framer-motion";
import { useEffect, useRef, type CSSProperties, type TouchEvent } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import PokemonStatsCard from "../components/PokemonStatsCard";
import AbilitiesCard from "../components/abilitiesCard/AbilitiesCard";
import EvolutionChain from "../components/evolutionChain/EvolutionChain";
import PageHeader from "../components/header/PageHeader";
import OtherForms from "../components/otherForms/OtherForms";
import PokemonBreedingCard from "../components/pokemonBreeding/PokemonBreedingCard";
import PokemonDescriptionCard from "../components/pokemonDescriptionCard/PokemonDescriptionCard";
import PokemonInfoDetailsCard from "../components/pokemonInfoDetailsCard/PokemonInfoDetailsCard";
import PokemonInfoHeaderCard from "../components/pokemonInfoHeaderCard/PokemonInfoHeaderCard";
import PokemonMoves from "../components/pokemonMoves/PokemonMoves";
import TypeCard from "../components/typeCard/TypeCard";
import useMasonryGrid from "../hooks/useMasonryGrid";
import usePokemonColor from "../hooks/usePokemonColor";
import usePokemonInfo from "../hooks/usePokemonInfo";
import usePokemonStore from "../store";

const isStringList = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item: unknown) => typeof item === "string");

function PokemonDetailsPage() {
  const { name } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const language = usePokemonStore((state) => state.language);
  const color = usePokemonColor({ slug: name ?? "" });
  const { pokemonSpecies, pokemonForm, error } = usePokemonInfo(name ?? "");
  const detailsGridRef = useRef<HTMLDivElement>(null);
  const touchStart = useRef<{ id: number; x: number; y: number } | null>(null);
  const list: unknown = location.state?.pokemonList;
  const pokemonList = isStringList(list) ? list : [];
  const currentIndex = name ? pokemonList.indexOf(name) : -1;

  useMasonryGrid(detailsGridRef);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const handleTouchStart = (event: TouchEvent<HTMLDivElement>) => {
    touchStart.current = null;
    if (
      window.innerWidth > 576 ||
      currentIndex < 0 ||
      event.touches.length !== 1 ||
      (event.target instanceof Element && event.target.closest(
        ".pokemon-description-card, .moves-table-container, [role='dialog'], button, a, input, select, textarea",
      ))
    ) return;

    const touch = event.touches[0];
    touchStart.current = { id: touch.identifier, x: touch.clientX, y: touch.clientY };
  };

  const handleTouchEnd = (event: TouchEvent<HTMLDivElement>) => {
    const start = touchStart.current;
    touchStart.current = null;
    if (!start || event.touches.length !== 0) return;
    const touch = Array.from(event.changedTouches).find((item) => item.identifier === start.id);
    if (!touch) return;
    const deltaX = touch.clientX - start.x;
    const deltaY = touch.clientY - start.y;
    if (Math.abs(deltaX) < 60 || Math.abs(deltaX) <= Math.abs(deltaY) * 1.5) return;

    const next = pokemonList[currentIndex + (deltaX < 0 ? 1 : -1)];
    if (next) {
      navigate(`/pokemon/${next}`, { replace: true, state: { pokemonList } });
      window.scrollTo(0, 0);
    }
  };

  if (!name) {
    return null;
  }

  if (error) {
    return (
      <>
        <PageHeader />
        <div>Error loading Pokémon: {error.message}</div>
      </>
    );
  }
  const _name = pokemonSpecies?.names.find((n) => n.language.name === language)?.name;
  const _formName = pokemonForm?.names.find((f) => f.language.name === language)?.name;
  document.title = `Pokédex | ${_formName ?? _name}`;

  return (
    <div
      className="pokemon-details-page"
      style={{ "--pokemon-color": color } as CSSProperties}
    >
      <PageHeader />
      <motion.div
        className="pokemon-details" 
        ref={detailsGridRef}
        onTouchStart={handleTouchStart}
        onTouchMove={(event) => {
          if (event.touches.length !== 1) touchStart.current = null;
        }}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={() => { touchStart.current = null; }}
        initial={{ y: window.innerHeight, height: "0%" }}
        animate={{ y: 0, height: "100%", transition: { duration: 0.5 } }}
        exit={{ opacity: 0 }}
      >
        <PokemonInfoHeaderCard key={name} slug={name} />
        <EvolutionChain slug={name} />
        <PokemonDescriptionCard slug={name} />
        <PokemonInfoDetailsCard  slug={name} />
        <PokemonBreedingCard slug={name} />
        <PokemonStatsCard slug={name} />
        <TypeCard slug={name} />
        <AbilitiesCard slug={name} />
        <PokemonMoves slug={name} />
        <OtherForms slug={name} />
      </motion.div>
    </div>
  );
}

export default PokemonDetailsPage;
