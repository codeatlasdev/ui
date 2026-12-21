import { defineGroup } from "../catalog.js";

export const pageShell = defineGroup("pageShell", {
	en: {
		aside: "Page sidebar",
		/** Name of the menu button that holds the header actions that do not fit (those without `data-priority="primary"`). */
		more: "More",
		/** Name of the status chip row under the page title. */
		status: "Status",
		/** Button that opens the `filters` popover. */
		filters: "Filters",
		/** After the count on that button, for assistive tech: "Filters, 2 active". */
		active: (_n: number) => "active",
		/** Name of the row of active filter chips. */
		activeFilters: "Active filters",
		/** Footer of the `filters` panel: clears every filter (`onclearfilters`). */
		clearFilters: "Clear filters",
		/** Footer of the `filters` panel: closes it. */
		done: "Done",
		/** Name of the `titleMenu` chevron beside the page title. */
		titleMenu: (title: string) => `${title} options`,
	},
	"pt-BR": {
		aside: "Barra lateral da página",
		more: "Mais",
		status: "Situação",
		filters: "Filtros",
		active: (n: number) => (n === 1 ? "ativo" : "ativos"),
		activeFilters: "Filtros ativos",
		clearFilters: "Limpar filtros",
		done: "Concluir",
		titleMenu: (title: string) => `Opções de ${title}`,
	},
});
