import { useQuery } from "@tanstack/react-query";
import pokedex from "../services/pokedexService";
import { Item, NamedAPIResource } from "pokeapi-js-wrapper";

interface Props {
  slug: string;
}

interface ItemWithPrices extends Item {
  prices?: ItemPrice[] 
}

interface ItemPrice {
  purchase_price: number;
  sell_price: string;
  currency: NamedAPIResource;
  version_group: NamedAPIResource;
}

const useItem = ({ slug }: Props) => {
  return useQuery<ItemWithPrices | null, Error>({
    queryKey: ["items", slug],
    queryFn: () => slug && pokedex.getItemByName(slug) || Promise.resolve(null),
    staleTime: 24 * 60 * 60 * 1000, // 24 hours
  });
};

export default useItem;
