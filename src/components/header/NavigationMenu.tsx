import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useLocation } from "react-router-dom";
import { gameVersionGroups, gameVersions } from "../../assets/gameVersions";
import pokedex from "../../services/pokedexService";
import usePokemonStore from "../../store";
import ConfirmModal from "../confirmModal/ConfirmModal";
import SwitchToggle from "./SwitchToggle";

const links = [
  { to: "/pokemon", label: "Pokémon" },
  { to: "/favorites", label: "Favorites" },
  { to: "/types", label: "Types" },
  { to: "/egg-groups", label: "Egg Groups" },
  { to: "/evolution-chains", label: "Evolution Chains" },
  { to: "/moves", label: "Moves" },
  { to: "/items", label: "Items" },
];

const versionGroupLabel = (name: string) =>
  gameVersionGroups[name]?.map((version) => gameVersions[version] ?? version).join(" / ")
  ?? name.split("-").map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(" ");

const versionGroupQuery = (name: string) => ({
  queryKey: ["version-group", name],
  queryFn: () => pokedex.getVersionGroupByName(name),
  staleTime: 24 * 60 * 60 * 1000,
});

const NavigationMenu = () => {
  const { pokedexMode, setPokedexMode, gameVersionGroup, setGameVersionGroup,
    pokedexes, setPokedexes, selectedPokedex, setSelectedPokedex, language } = usePokemonStore();
  const [open, setOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const location = useLocation();
  const queryClient = useQueryClient();
  const { data: versionGroups, isLoading, error, refetch } = useQuery({
    queryKey: ["version-groups"],
    queryFn: async () => {
      const list = await pokedex.getVersionGroupsList({ offset: 0, limit: 10000 });
      const groups = await Promise.all(list.results.map(({ name }) =>
        queryClient.query(versionGroupQuery(name))
      ));
      return {
        all: list.results,
        available: list.results.filter((_, index) => groups[index].pokedexes.length > 0),
      };
    },
    enabled: open,
    staleTime: 24 * 60 * 60 * 1000,
  });
  const { data: loadedPokedexes } = useQuery({
    queryKey: ["version-group-pokedexes", gameVersionGroup],
    queryFn: async () => {
      const versionGroup = await queryClient.fetchQuery(versionGroupQuery(gameVersionGroup));
      return Promise.all(versionGroup.pokedexes.map(({ name }) => pokedex.getPokedexByName(name)));
    },
    enabled: !!gameVersionGroup,
    staleTime: 24 * 60 * 60 * 1000,
  });
  const savedGroupMissing = gameVersionGroup && !versionGroups?.available.some(({ name }) => name === gameVersionGroup);

  useEffect(() => {
    if (loadedPokedexes) setPokedexes(gameVersionGroup, loadedPokedexes);
  }, [gameVersionGroup, loadedPokedexes, setPokedexes]);

  useEffect(() => {
    setOpen(false);
  }, [location]);

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open]);

  return (
    <>
      <button
        ref={buttonRef}
        className="navigation-toggle"
        type="button"
        aria-label={open ? "Close navigation menu" : "Open navigation menu"}
        aria-expanded={open}
        aria-controls="main-navigation"
        onClick={() => setOpen((current) => !current)}
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M3 6h18M3 12h18M3 18h18" />
        </svg>
      </button>
      {createPortal(<>
        {open && <div className="navigation-backdrop" aria-hidden="true" onClick={() => {
          setOpen(false);
          buttonRef.current?.focus();
        }} />}
        <nav id="main-navigation" className="navigation-sidebar" aria-label="Main navigation" hidden={!open}>
          <div className="navigation-sidebar__heading">
            <span>Navigation</span>
            <button type="button" aria-label="Close navigation menu" onClick={() => {
              setOpen(false);
              buttonRef.current?.focus();
            }}>
              &times;
            </button>
          </div>
          {links.map(({ to, label }) => {
            const active = location.pathname === to || location.pathname.startsWith(`${to}/`) ||
              (to === "/pokemon" && location.pathname === "/") ||
              (to === "/types" && location.pathname.startsWith("/type/"));
            return (
              <Link
                key={to}
                to={to}
                aria-current={active ? "page" : undefined}
                className={active ? "active" : undefined}
                onClick={() => setOpen(false)}
              >
                {label}
              </Link>
            );
          })}
          <hr />
          <div className="navigation-sidebar__version">
            <label htmlFor="game-version-group">Game version</label>
            <select
              id="game-version-group"
              value={gameVersionGroup}
              onChange={(event) => setGameVersionGroup(event.currentTarget.value)}
              aria-describedby="game-version-note"
            >
              <option value="">All versions</option>
              {savedGroupMissing && <option value={gameVersionGroup}>{versionGroupLabel(gameVersionGroup)}</option>}
              {versionGroups?.available.map(({ name }) => (
                <option key={name} value={name}>{versionGroupLabel(name)}</option>
              ))}
            </select>
            {isLoading && <p role="status">Loading game versions...</p>}
            {error && <p role="alert">Could not load game versions. <button type="button" onClick={() => void refetch()}>Retry</button></p>}
            {pokedexes.length > 1 && (
              <>
                <label htmlFor="pokedex-selection">Pokédex</label>
                <select id="pokedex-selection" value={selectedPokedex} onChange={(event) => setSelectedPokedex(event.currentTarget.value)}>
                  {pokedexes.map((entry) => (
                    <option key={entry.name} value={entry.name}>
                      {entry.names.find((name) => name.language.name === language)?.name ?? versionGroupLabel(entry.name)}
                    </option>
                  ))}
                </select>
              </>
            )}
            <p id="game-version-note">Version filtering is not available yet.</p>
          </div>
          <SwitchToggle
            label={`Toggle Pokedex Mode`}
            accessibleLabel="toggle pokedex mode"
            checked={!!pokedexMode}
            onClick={() => (pokedexMode ? setPokedexMode(false) : setConfirmOpen(true))}
          />
          <div className="navigation-sidebar__footer">
            <span>© {new Date().getFullYear()} Pokédex React App. <br /> Pokémon, Pokémon characters and related marks belong to their respective owners.</span>
            <a href="https://github.com/felagund1789/pokedex-react-app" target="_blank" rel="noreferrer">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61-.546-1.387-1.333-1.756-1.333-1.756-1.09-.745.083-.729.083-.729 1.205.084 1.84 1.237 1.84 1.237 1.07 1.835 2.807 1.305 3.492.998.108-.776.418-1.305.762-1.605-2.665-.3-5.467-1.332-5.467-5.93 0-1.31.467-2.38 1.235-3.22-.123-.303-.535-1.523.117-3.176 0 0 1.008-.322 3.3 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.29-1.552 3.297-1.23 3.297-1.23.653 1.653.241 2.873.118 3.176.77.84 1.233 1.91 1.233 3.22 0 4.61-2.807 5.625-5.48 5.92.43.372.823 1.102.823 2.222 0 1.606-.015 2.9-.015 3.293 0 .322.216.694.825.576C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
              </svg>
              GitHub repository
            </a>
          </div>
        </nav>
        {confirmOpen && (
          <ConfirmModal
            title="Enable Pokédex mode?"
            message="Uncaught Pokémon will have a silhouette instead of the Pokémon image, and you can mark them as caught by clicking on the silhouette."
            confirmText="Yes"
            cancelText="No"
            onConfirm={() => setPokedexMode(true)}
            onClose={() => setConfirmOpen(false)}
          />
        )}
      </>, document.body)}
    </>
  );
};

export default NavigationMenu;
