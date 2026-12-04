import { createBrowserRouter } from "react-router-dom";
import Layout from "./pages/Layout";
import PokemonPage from "./pages/PokemonPage";
import PokemonDetailsPage from "./pages/PokemonDetailsPage";
import ErrorPage from "./pages/ErrorPage";
import TypesPage from "./pages/TypesPage";
import TypePage from "./pages/TypePage";
import MovesPage from "./pages/MovesPage";
import ItemsPage from "./pages/ItemsPage";
import EggGroupsPage from "./pages/EggGroupsPage";
import EggGroupPage from "./pages/EggGroupPage";
import EvolutionChainsPage from "./pages/EvolutionChainsPage";
import FavoritesPage from "./pages/FavoritesPage";

const router = createBrowserRouter([
  {
    path: "/",
    element: <Layout />,
    errorElement: <ErrorPage />,
    children: [
      { index: true, element: <PokemonPage /> },
      { path: "pokemon", element: <PokemonPage /> },
      { path: "favorites", element: <FavoritesPage /> },
      { path: "moves", element: <MovesPage /> },
      { path: "items", element: <ItemsPage /> },
      { path: "types", element: <TypesPage /> },
      { path: "types/:type", element: <TypePage /> },
      { path: "egg-groups", element: <EggGroupsPage /> },
      { path: "egg-groups/:eggGroup", element: <EggGroupPage /> },
      { path: "evolution-chains", element: <EvolutionChainsPage /> },
      { path: "type/:type/:type2", element: <TypePage /> },
      {
        path: "pokemon/:name",
        element: <PokemonDetailsPage />,
      },
    ],
  },
]);

export default router;
