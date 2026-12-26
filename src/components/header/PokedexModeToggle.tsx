import { useState } from "react";
import { createPortal } from "react-dom";
import usePokemonStore from "../../store";
import ConfirmModal from "../confirmModal/ConfirmModal";
import SwitchToggle from "./SwitchToggle";

const PokedexModeToggle = () => {
  const { pokedexMode, setPokedexMode } = usePokemonStore();
  const [confirmOpen, setConfirmOpen] = useState(false);

  return (
    <>
      <SwitchToggle
        label="Toggle Pokedex Mode"
        accessibleLabel="toggle pokedex mode"
        checked={!!pokedexMode}
        onClick={() => (pokedexMode ? setPokedexMode(false) : setConfirmOpen(true))}
      />
      {confirmOpen && createPortal(
        <ConfirmModal
          title="Enable Pokédex mode?"
          message="Uncaught Pokémon will have a silhouette instead of the Pokémon image, and you can mark them as caught by clicking on the silhouette."
          confirmText="Yes"
          cancelText="No"
          onConfirm={() => setPokedexMode(true)}
          onClose={() => setConfirmOpen(false)}
        />,
        document.body,
      )}
    </>
  );
};

export default PokedexModeToggle;
