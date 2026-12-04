import { useEffect, useState } from "react";
import InfiniteScroll from "react-infinite-scroll-component";
import { useNavigate } from "react-router-dom";
import PageHeader from "../components/header/PageHeader";
import PokemonCard from "../components/pokemonCard/PokemonCard";
import PokemonCardSkeleton from "../components/pokemonCard/PokemonCardSkeleton";
import "../components/pokemonList/PokemonList.css";
import { getFavorites } from "../utils/favorites";
import "./TypesPage.css";

const PAGE_SIZE = 20;

const FavoritesPage = () => {
  const navigate = useNavigate();
  const [favorites] = useState(getFavorites);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const visible = favorites.slice(0, visibleCount);

  useEffect(() => {
    document.title = "Pokédex | Favorites";
  }, []);

  return (
    <>
      <PageHeader />
      <main className="types-page">
        <h1>Favorites</h1>
        {favorites.length === 0 && <p>No favorite Pokémon yet.</p>}
        <InfiniteScroll
          className="pokemon-list"
          dataLength={visible.length}
          hasMore={visible.length < favorites.length}
          next={() => setVisibleCount((count) => count + PAGE_SIZE)}
          loader={<PokemonCardSkeleton />}
        >
          {visible.map((slug) => (
            <PokemonCard key={slug} slug={slug} onClick={() => navigate(`/pokemon/${slug}`)} />
          ))}
        </InfiniteScroll>
      </main>
    </>
  );
};

export default FavoritesPage;
