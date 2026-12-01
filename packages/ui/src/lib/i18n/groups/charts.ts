import { defineGroup } from "../catalog.js";

export const charts = defineGroup("charts", {
	en: {
		high: "High",
		low: "Low",
		/** Accessible name of a chart that has no data yet (#1079). */
		empty: "No data yet",
		/** Accessible name of a chart whose data is loading (#1079). */
		loading: "Loading chart",
		/** ChartCard: accessible name of the series legend, the message of a chart that failed to load, and its retry button. */
		legend: "Legend",
		error: "Could not load the chart",
		retry: "Try again",
	},
	"pt-BR": {
		high: "Alto",
		low: "Baixo",
		empty: "Ainda sem dados",
		loading: "Carregando gráfico",
		legend: "Legenda",
		error: "Não foi possível carregar o gráfico",
		retry: "Tentar de novo",
	},
});
