import { Color, getColorSync, getPaletteSync } from "colorthief";
import { useLayoutEffect, useState } from "react";
import usePokemonInfo from "./usePokemonInfo";

// This function calculates the perceived brightness of a color using the formula for luminance. 
// It is used to filter out colors that are too dark or too light when selecting a dominant color for the Pokémon image.
// output values range from 0 (darkest) to 255 (brightest)
const colorBrightness = (color: Color): number => {
  const { r, g, b } = color.rgb();
  return 0.299 * r + 0.587 * g + 0.114 * b;
};

interface Props {
  slug: string;
}

const usePokemonColor = ({ slug }: Props) => {
  const { pokemonForm, pokemon } = usePokemonInfo(slug);
  const [pokemonColor, setPokemonColor] = useState<string | null>(null);
  const imgUrl = pokemonForm?.sprites.other["official-artwork"].front_default ||
                 pokemon?.sprites.other["official-artwork"].front_default;

  useLayoutEffect(() => {
    const storedColor = imgUrl ? localStorage.getItem(imgUrl) : null;
    if (storedColor) {
      setPokemonColor(storedColor);
    } else {
      setPokemonColor(null);
      if (!imgUrl) return;
      const img = document.createElement("img");
      img.crossOrigin = "anonymous";
      img.style.display = "none";
      const handleLoad = () => {
        const palette = (getPaletteSync(img) ?? [])
          .filter(c => colorBrightness(c) > 63 && colorBrightness(c) < 224);

        const dominantColor = getColorSync(img);
        const selectedColor = dominantColor && 
          colorBrightness(dominantColor) > 63 && 
          colorBrightness(dominantColor) < 224
            ? dominantColor
            : palette[0];

        const color = selectedColor?.hex() ?? null;
        if (color) localStorage.setItem(imgUrl, color);
        setPokemonColor(color);
        img.remove();
      };
      const handleError = () => {
        console.error(`Could not load Pokémon artwork for color extraction: ${imgUrl}`);
      };
      img.addEventListener("load", handleLoad);
      img.addEventListener("error", handleError);
      img.src = imgUrl;
      return () => {
        img.removeEventListener("load", handleLoad);
        img.removeEventListener("error", handleError);
      };
    }
  }, [imgUrl]);

  return pokemonColor;
};

export default usePokemonColor;
