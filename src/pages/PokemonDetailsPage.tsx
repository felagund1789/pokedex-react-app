import { motion, useReducedMotion, type MotionValue } from "framer-motion";
import { useEffect, useRef, useState, type CSSProperties } from "react";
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
import usePokemonDetailsSwipe from "../hooks/usePokemonDetailsSwipe";
import usePokemonInfo from "../hooks/usePokemonInfo";
import usePokemonStore from "../store";

const isStringList = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item: unknown) => typeof item === "string");

function DetailsGrid({ slug, offset, preview, side, reducedMotion, color }: {
  slug: string;
  offset: MotionValue<number>;
  preview?: boolean;
  side?: "previous" | "next";
  reducedMotion: boolean | null;
  color?: string | null;
}) {
  const gridRef = useRef<HTMLDivElement | null>(null);
  const { loading, error } = usePokemonInfo(slug);
  useMasonryGrid(gridRef);

  return (
    <motion.div
      className={`pokemon-details${preview ? ` pokemon-details-preview pokemon-details-preview--${side}` : ""}`}
      ref={(element) => {
        gridRef.current = element;
        if (element && preview) element.inert = true;
      }}
      aria-hidden={preview || undefined}
      style={{ ...({ "--pokemon-preview-color": color ?? undefined } as CSSProperties), x: offset }}
      initial={preview || reducedMotion ? false : { y: window.innerHeight, height: "0%" }}
      animate={preview ? undefined : { y: 0, height: "100%", transition: { duration: 0.5 } }}
    >
      {preview && error ? (
        <div>Error loading Pokémon: {error.message}</div>
      ) : preview && loading ? (
        <div>Loading Pokémon...</div>
      ) : (
        <>
          <PokemonInfoHeaderCard key={slug} slug={slug} />
          <EvolutionChain slug={slug} />
          <PokemonDescriptionCard slug={slug} />
          <PokemonInfoDetailsCard slug={slug} />
          <PokemonBreedingCard slug={slug} />
          <PokemonStatsCard slug={slug} />
          <TypeCard slug={slug} />
          <AbilitiesCard slug={slug} />
          <PokemonMoves slug={slug} />
          <OtherForms slug={slug} />
        </>
      )}
    </motion.div>
  );
}

function DetailsPreview({ slug, offset, side }: {
  slug: string;
  offset: MotionValue<number>;
  side: "previous" | "next";
}) {
  const color = usePokemonColor({ slug });
  return <DetailsGrid slug={slug} offset={offset} preview side={side} color={color} reducedMotion={false} />;
}

function PokemonDetailsPage() {
  const { name } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const language = usePokemonStore((state) => state.language);
  const color = usePokemonColor({ slug: name ?? "" });
  const { pokemonSpecies, pokemonForm, error } = usePokemonInfo(name ?? "");
  const reducedMotion = useReducedMotion();
  const [mobile, setMobile] = useState(() => window.innerWidth <= 576);
  const list: unknown = location.state?.pokemonList;
  const pokemonList = isStringList(list) ? list : [];
  const currentIndex = name ? pokemonList.indexOf(name) : -1;
  const {
    offset,
    handleTouchStart,
    handleTouchMove,
    handleTouchEnd,
    handleTouchCancel,
  } = usePokemonDetailsSwipe({
    name,
    locationKey: location.key,
    currentIndex,
    pokemonList,
    reducedMotion,
    navigate,
  });

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    const updateMobile = () => setMobile(window.innerWidth <= 576);
    window.addEventListener("resize", updateMobile);
    return () => window.removeEventListener("resize", updateMobile);
  }, []);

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
      <div
        className="pokemon-details-panels"
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchCancel}
      >
        <DetailsGrid slug={name} offset={offset} reducedMotion={reducedMotion} />
        {mobile && !reducedMotion && currentIndex >= 0 && pokemonList[currentIndex - 1] && (
          <DetailsPreview key={`previous:${pokemonList[currentIndex - 1]}`} slug={pokemonList[currentIndex - 1]}
            offset={offset} side="previous" />
        )}
        {mobile && !reducedMotion && currentIndex >= 0 && pokemonList[currentIndex + 1] && (
          <DetailsPreview key={`next:${pokemonList[currentIndex + 1]}`} slug={pokemonList[currentIndex + 1]}
            offset={offset} side="next" />
        )}
      </div>
    </div>
  );
}

export default PokemonDetailsPage;
