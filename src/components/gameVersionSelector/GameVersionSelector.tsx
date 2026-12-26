import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { gameVersionGroups, gameVersions } from "../../assets/gameVersions";
import useVersionGroups, { useVersionGroupPokedexes } from "../../hooks/useVersionGroups";
import usePokemonStore from "../../store";
import "./GameVersionSelector.css";

const versionGroupLabel = (name: string) =>
  gameVersionGroups[name]?.map((version) => gameVersions[version] ?? version).join(" / ")
  ?? name.split("-").map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(" ");

const versionGroupClass = (name: string) =>
  `game-version--${name}${gameVersionGroups[name] ? " game-version--colored" : ""}`;

const scrollToPokedex = (content: HTMLDivElement | null, heading: HTMLHeadingElement | null) => {
  if (content && heading) {
    content.scrollTop += heading.getBoundingClientRect().top - content.getBoundingClientRect().top;
  }
};

const GameVersionSelector = () => {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const pokedexHeadingRef = useRef<HTMLHeadingElement>(null);
  const { gameVersionGroup, setGameVersionGroup, pokedexes,
    selectedPokedex, setSelectedPokedex, language } = usePokemonStore();
  const { data: versionGroups, isLoading, error, refetch } = useVersionGroups(open);
  useVersionGroupPokedexes(gameVersionGroup);
  const savedGroupMissing = gameVersionGroup && !versionGroups?.available.some(({ name }) => name === gameVersionGroup);
  const generations = Array.from(new Map(versionGroups?.available.map(({ generation }) =>
    [generation.name, generation]
  )).values()).sort((a, b) =>
    Number(a.url.split("/").filter(Boolean).pop()) - Number(b.url.split("/").filter(Boolean).pop())
  );

  const close = useCallback(() => {
    setOpen(false);
    if (window.history.state?.gameVersionSelectorOpen) {
      window.history.back();
    }
    buttonRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!open) return;

    const state = window.history.state;
    window.history.pushState(
      { ...(state && typeof state === "object" ? state : {}), gameVersionSelectorOpen: true },
      "",
      window.location.href,
    );
    const handlePopState = () => {
      setOpen(false);
      buttonRef.current?.focus();
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [open]);

  useEffect(() => {
    if (open && !isLoading) scrollToPokedex(contentRef.current, pokedexHeadingRef.current);
  }, [open, gameVersionGroup, pokedexes.length, isLoading]);

  useEffect(() => {
    if (!open) return;

    const dialog = dialogRef.current;
    dialog?.querySelector<HTMLButtonElement>("button")?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        close();
      } else if (event.key === "Tab" && dialog) {
        const buttons = Array.from(dialog.querySelectorAll<HTMLButtonElement>("button:not(:disabled)"));
        const first = buttons[0];
        const last = buttons[buttons.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first?.focus();
        }
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open, close]);

  const selectGameVersion = (name: string) => {
    if (name === gameVersionGroup) scrollToPokedex(contentRef.current, pokedexHeadingRef.current);
    setGameVersionGroup(name);
  };

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className="game-version-toggle"
        aria-label="Choose game version"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M7 6h10a5 5 0 0 1 4.9 6l-.8 4a2.5 2.5 0 0 1-4.1 1.4L14.5 15h-5l-2.5 2.4A2.5 2.5 0 0 1 2.9 16l-.8-4A5 5 0 0 1 7 6Z" />
          <path d="M7 9v4M5 11h4M15 10h.01M18 12h.01" strokeLinecap="round" />
        </svg>
      </button>
      {open && createPortal(
        <div className="game-version-modal" onClick={close}>
          <div
            ref={dialogRef}
            className="game-version-modal__box"
            role="dialog"
            aria-modal="true"
            aria-labelledby="game-version-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="game-version-modal__heading">
              <h2 id="game-version-title">Game version</h2>
              <button type="button" aria-label="Close game version selection" onClick={close}>&times;</button>
            </div>
            <div ref={contentRef} className="game-version-modal__content">
              <div className="game-version-modal__list" role="group" aria-label="Game version">
                <button type="button" aria-pressed={!gameVersionGroup} onClick={() => setGameVersionGroup("")}>All versions</button>
                {savedGroupMissing && (
                  <button type="button" className={versionGroupClass(gameVersionGroup)} aria-pressed="true" onClick={() => selectGameVersion(gameVersionGroup)}>
                    {versionGroupLabel(gameVersionGroup).split("/").map((part) => (<div key={part}>{part.trim()}</div>))}
                  </button>
                )}
              </div>
              {generations.map((generation) => {
                const label = `Generation ${generation.name.replace(/^generation-/, "").toUpperCase()}`;
                return (
                  <section key={generation.name}>
                    <h3>{label}</h3>
                    <div className="game-version-modal__list" role="group" aria-label={label}>
                      {versionGroups?.available.filter((group) => group.generation.name === generation.name).map(({ name }) => (
                        <button key={name} type="button" className={versionGroupClass(name)} aria-pressed={gameVersionGroup === name} onClick={() => selectGameVersion(name)}>
                          {versionGroupLabel(name).split("/").map((part) => (<div key={part}>{part.trim()}</div>))}
                        </button>
                      ))}
                    </div>
                  </section>
                );
              })}
              {isLoading && <p role="status">Loading game versions...</p>}
              {error && <p role="alert">Could not load game versions. <button type="button" onClick={() => void refetch()}>Retry</button></p>}
              {pokedexes.length > 1 && (
                <>
                  <h3 ref={pokedexHeadingRef}>Pokédex</h3>
                  <div className="game-version-modal__list" role="group" aria-label="Pokédex">
                    {pokedexes.map((entry) => (
                      <button key={entry.name} type="button" aria-pressed={selectedPokedex === entry.name} onClick={() => setSelectedPokedex(entry.name)}>
                        {entry.names.find((name) => name.language.name === language)?.name ?? versionGroupLabel(entry.name)}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
};

export default GameVersionSelector;
