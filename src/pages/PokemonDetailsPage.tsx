import { animate, motion, useMotionValue, useReducedMotion, type MotionValue } from "framer-motion";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type TouchEvent } from "react";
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
  const touchStart = useRef<{
    id: number;
    x: number;
    y: number;
    axis: "horizontal" | "vertical" | null;
  } | null>(null);
  const offset = useMotionValue(0);
  const reducedMotion = useReducedMotion();
  const animation = useRef<ReturnType<typeof animate> | null>(null);
  const transitioning = useRef(false);
  const [mobile, setMobile] = useState(() => window.innerWidth <= 576);
  const list: unknown = location.state?.pokemonList;
  const pokemonList = isStringList(list) ? list : [];
  const currentIndex = name ? pokemonList.indexOf(name) : -1;

  useEffect(() => {
    window.scrollTo(0, 0);
    return () => animation.current?.stop();
  }, []);

  useEffect(() => {
    const updateMobile = () => setMobile(window.innerWidth <= 576);
    window.addEventListener("resize", updateMobile);
    return () => window.removeEventListener("resize", updateMobile);
  }, []);

  useLayoutEffect(() => {
    animation.current?.stop();
    touchStart.current = null;
    offset.set(0);
    transitioning.current = false;
  }, [location.key, name, offset]);

  const resetSwipe = () => {
    animation.current?.stop();
    if (reducedMotion) {
      offset.set(0);
    } else {
      animation.current = animate(offset, 0, { duration: 0.2, ease: "easeOut" });
    }
  };

  const handleTouchStart = (event: TouchEvent<HTMLDivElement>) => {
    if (touchStart.current && event.touches.length !== 1) resetSwipe();
    touchStart.current = null;
    if (
      window.innerWidth > 576 ||
      currentIndex < 0 ||
      transitioning.current ||
      event.touches.length !== 1 ||
      (event.target instanceof Element && event.target.closest(
        ".pokemon-description-card, .moves-table-container, [role='dialog'], button, a, input, select, textarea",
      ))
    ) return;

    animation.current?.stop();
    offset.set(0);
    const touch = event.touches[0];
    touchStart.current = { id: touch.identifier, x: touch.clientX, y: touch.clientY, axis: null };
  };

  const handleTouchMove = (event: TouchEvent<HTMLDivElement>) => {
    const start = touchStart.current;
    if (!start) return;
    if (event.touches.length !== 1) {
      touchStart.current = null;
      resetSwipe();
      return;
    }
    const touch = Array.from(event.touches).find((item) => item.identifier === start.id);
    if (!touch) return;
    const deltaX = touch.clientX - start.x;
    const deltaY = touch.clientY - start.y;
    if (!start.axis && Math.max(Math.abs(deltaX), Math.abs(deltaY)) >= 8) {
      start.axis = Math.abs(deltaX) > Math.abs(deltaY) * 1.5 ? "horizontal" : "vertical";
    }
    if (start.axis === "horizontal" && !reducedMotion) {
      const hasNeighbor = Boolean(pokemonList[currentIndex + (deltaX < 0 ? 1 : -1)]);
      offset.set(Math.max(-window.innerWidth, Math.min(window.innerWidth, deltaX)) * (hasNeighbor ? 1 : 0.2));
    }
  };

  const handleTouchEnd = (event: TouchEvent<HTMLDivElement>) => {
    const start = touchStart.current;
    touchStart.current = null;
    if (!start) return;
    const touch = event.touches.length === 0
      ? Array.from(event.changedTouches).find((item) => item.identifier === start.id)
      : undefined;
    const deltaX = touch ? touch.clientX - start.x : 0;
    const deltaY = touch ? touch.clientY - start.y : 0;
    const direction = deltaX < 0 ? -1 : 1;
    const next = start.axis !== "vertical" && Math.abs(deltaX) >= 60 && Math.abs(deltaX) > Math.abs(deltaY) * 1.5
      ? pokemonList[currentIndex - direction]
      : undefined;

    if (!next || next === name) {
      resetSwipe();
      return;
    }

    const goToNext = () => {
      navigate(`/pokemon/${next}`, { replace: true, state: { pokemonList } });
      window.scrollTo(0, 0);
    };
    transitioning.current = true;
    if (reducedMotion) {
      goToNext();
    } else {
      animation.current = animate(offset, direction * window.innerWidth, {
        duration: 0.18,
        ease: "easeIn",
        onComplete: goToNext,
      });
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
      <div
        className="pokemon-details-panels"
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={() => {
          touchStart.current = null;
          resetSwipe();
        }}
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
