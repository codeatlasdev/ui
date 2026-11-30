import { defineGroup } from "../catalog.js";

export const filterBar = defineGroup("filterBar", {
	en: {
		/** Name of the filter group and of the button that opens the filters sheet. */
		filters: "Filters",
		/** Option that removes a filter (its closed trigger shows the filter's own name). */
		all: "All",
		/** Name of the row of removable chips. */
		active: "Active filters",
		/** Button that drops every filter at once. */
		clearAll: "Clear all",
		/** Button in the sheet that resets the draft. */
		clear: "Clear",
		/** Sheet button that applies the draft; `n` is the number of results it would give, when known. */
		apply: (n?: number) =>
			n === undefined ? "Show results" : n === 1 ? "Show 1 result" : `Show ${n} results`,
		/** Spoken after every change of the result count. */
		results: (n: number) => (n === 0 ? "No results" : n === 1 ? "1 result" : `${n} results`),
		/** Empty result. */
		emptyTitle: "No results",
		emptyDescription: "Nothing matches the filters in force.",
		removeLast: "Remove last filter",
		clearFilters: "Clear filters",
	},
	"pt-BR": {
		filters: "Filtros",
		all: "Todos",
		active: "Filtros ativos",
		clearAll: "Limpar tudo",
		clear: "Limpar",
		apply: (n?: number) =>
			n === undefined ? "Ver resultados" : n === 1 ? "Ver 1 resultado" : `Ver ${n} resultados`,
		results: (n: number) =>
			n === 0 ? "Nenhum resultado" : n === 1 ? "1 resultado" : `${n} resultados`,
		emptyTitle: "Nenhum resultado",
		emptyDescription: "Nada corresponde aos filtros em uso.",
		removeLast: "Remover o último filtro",
		clearFilters: "Limpar filtros",
	},
});
