import { useEffect, useState } from "react";
import InfiniteScroll from "react-infinite-scroll-component";
import { useNavigate } from "react-router-dom";
import PageHeader from "../components/header/PageHeader";
import PokemonCard from "../components/pokemonCard/PokemonCard";
import PokemonCardSkeleton from "../components/pokemonCard/PokemonCardSkeleton";
import "../components/pokemonList/PokemonList.css";
import usePokemonStore from "../store";
import "./TypesPage.css";

const PAGE_SIZE = 20;

const FavoritesPage = () => {
  const { favorites } = usePokemonStore();
  const navigate = useNavigate();
  const allFavorites = new Array(...favorites);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const visible = allFavorites.slice(0, visibleCount);

  useEffect(() => {
    document.title = "Pokédex | Favorites";
  }, []);

  return (
    <>
      <PageHeader />
      <main className="types-page">
        <h1>Favorites</h1>
        <p>
          Your favorites are stored in this device's local storage. Clearing the site data
          in your browser will erase them.
        </p>
        {allFavorites.length === 0 && <p>You have not marked any Pokémon as favorite yet. To add a Pokémon to your favorites, click the heart icon on its card.</p>}
        <InfiniteScroll
          className="pokemon-list"
          dataLength={visible.length}
          hasMore={visible.length < allFavorites.length}
          next={() => setVisibleCount((count) => count + PAGE_SIZE)}
          loader={<PokemonCardSkeleton />}
        >
          {visible.map((slug) => (
            <PokemonCard
              key={slug}
              slug={slug}
              onClick={() => navigate(`/pokemon/${slug}`, { state: { pokemonList: allFavorites } })}
            />
          ))}
        </InfiniteScroll>
      </main>
    </>
  );
};

export default FavoritesPage;
