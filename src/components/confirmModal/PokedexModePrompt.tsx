import usePokemonStore from "../../store";
import ConfirmModal from "./ConfirmModal";

const PokedexModePrompt = () => {
  const { pokedexMode, setPokedexMode } = usePokemonStore();

  if (pokedexMode !== undefined) return null;

  // Setting pokedexMode closes the modal, so onClose has nothing left to do
  return (
    <ConfirmModal
      title="Would you like to use the app in Pokédex mode?"
      message="Uncaught Pokémon will have a silhouette instead of the Pokémon image, and you can mark them as caught by clicking on the silhouette. Choose No to use it as a reference. You can change this anytime from the navigation menu."
      confirmText="Yes"
      cancelText="No"
      onConfirm={() => setPokedexMode(true)}
      onCancel={() => setPokedexMode(false)}
      onClose={() => {}}
    />
  );
};

export default PokedexModePrompt;
