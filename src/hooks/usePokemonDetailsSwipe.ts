import { animate, useMotionValue, type MotionValue } from "framer-motion";
import { useEffect, useLayoutEffect, useRef, type TouchEvent } from "react";
import type { NavigateFunction } from "react-router-dom";

interface Props {
  name: string | undefined;
  locationKey: string;
  currentIndex: number;
  pokemonList: string[];
  reducedMotion: boolean | null;
  navigate: NavigateFunction;
}

const usePokemonDetailsSwipe = ({
  name,
  locationKey,
  currentIndex,
  pokemonList,
  reducedMotion,
  navigate,
}: Props): {
  offset: MotionValue<number>;
  handleTouchStart: (event: TouchEvent<HTMLDivElement>) => void;
  handleTouchMove: (event: TouchEvent<HTMLDivElement>) => void;
  handleTouchEnd: (event: TouchEvent<HTMLDivElement>) => void;
  handleTouchCancel: () => void;
} => {
  const touchStart = useRef<{
    id: number;
    x: number;
    y: number;
    axis: "horizontal" | "vertical" | null;
  } | null>(null);
  const offset = useMotionValue(0);
  const animation = useRef<ReturnType<typeof animate> | null>(null);
  const transitioning = useRef(false);

  useEffect(() => () => animation.current?.stop(), []);

  useLayoutEffect(() => {
    animation.current?.stop();
    touchStart.current = null;
    offset.set(0);
    transitioning.current = false;
  }, [locationKey, name, offset]);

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

  const handleTouchCancel = () => {
    touchStart.current = null;
    resetSwipe();
  };

  return { offset, handleTouchStart, handleTouchMove, handleTouchEnd, handleTouchCancel };
};

export default usePokemonDetailsSwipe;
