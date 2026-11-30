import { defineGroup } from "../catalog.js";

export const charts = defineGroup("charts", {
	en: {
		high: "High",
		low: "Low",
		/** Accessible name of a chart that has no data yet (#1079). */
		empty: "No data yet",
		/** Accessible name of a chart whose data is loading (#1079). */
		loading: "Loading chart",
	},
	"pt-BR": {
		high: "Alto",
		low: "Baixo",
		empty: "Ainda sem dados",
		loading: "Carregando gráfico",
	},
});
