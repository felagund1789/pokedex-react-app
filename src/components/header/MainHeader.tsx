import pokemonLogo from "../../assets/pokedex.png";
import useOffset from "../../hooks/useOffset";
import GameVersionSelector from "../gameVersionSelector/GameVersionSelector";
import NavigationMenu from "./NavigationMenu";
import ThemeToggle from "./ThemeToggle";
import "./Header.css";

const MainHeader = () => {
  const offset = useOffset();

  return (
    <header className={offset === 0 ? "" : "collapsed"}>
      <NavigationMenu />
      <div className="spacer placeholder"></div>
      <img src={pokemonLogo} alt="Pokedex" />
      <div className="spacer"></div>
      <GameVersionSelector />
      <ThemeToggle />
    </header>
  );
};

export default MainHeader;
