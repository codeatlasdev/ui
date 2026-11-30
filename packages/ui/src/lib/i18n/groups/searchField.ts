import { defineGroup } from "../catalog.js";

export const searchField = defineGroup("searchField", {
	en: {
		/** Name of the button that empties the field. */
		clear: "Clear search",
		/** Spoken once the results of a search are known; zero is "No results". */
		results: (n: number) => (n === 0 ? "No results" : n === 1 ? "1 result" : `${n} results`),
	},
	"pt-BR": {
		clear: "Limpar busca",
		results: (n: number) =>
			n === 0 ? "Nenhum resultado" : n === 1 ? "1 resultado" : `${n} resultados`,
	},
});
