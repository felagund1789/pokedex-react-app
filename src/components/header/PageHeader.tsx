import { Link } from "react-router-dom";
import pokemonLogo from "../../assets/pokedex.png";
import "./Header.css";
import GameVersionSelector from "../gameVersionSelector/GameVersionSelector";
import NavigationMenu from "./NavigationMenu";
import ThemeToggle from "./ThemeToggle";

const PageHeader = () => {
  return (
    <header className="collapsed">
      <NavigationMenu />
      <Link to="/">
        <img src={pokemonLogo} alt="Pokedex" />
      </Link>
      <div className="spacer"></div>
      <GameVersionSelector />
      <ThemeToggle />
    </header>
  );
};

export default PageHeader;
