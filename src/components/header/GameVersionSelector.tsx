import { gameVersionGroups, gameVersions } from "../../assets/gameVersions";
import useVersionGroups, { useVersionGroupPokedexes } from "../../hooks/useVersionGroups";
import usePokemonStore from "../../store";

const versionGroupLabel = (name: string) =>
  gameVersionGroups[name]?.map((version) => gameVersions[version] ?? version).join(" / ")
  ?? name.split("-").map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(" ");

const GameVersionSelector = ({ open }: { open: boolean }) => {
  const { gameVersionGroup, setGameVersionGroup, pokedexes,
    selectedPokedex, setSelectedPokedex, language } = usePokemonStore();
  const { data: versionGroups, isLoading, error, refetch } = useVersionGroups(open);
  useVersionGroupPokedexes(gameVersionGroup);
  const savedGroupMissing = gameVersionGroup && !versionGroups?.available.some(({ name }) => name === gameVersionGroup);

  return (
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
  );
};

export default GameVersionSelector;
