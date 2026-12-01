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
		/** Default names of the four kinds that carry a data table (#776). */
		funnel: "Funnel chart",
		treemap: "Treemap",
		sankey: "Flow chart",
		candlestick: "Candlestick chart",
		/** Column heads of the data table that stands in for the picture. */
		stage: "Stage",
		item: "Item",
		value: "Value",
		share: "Share",
		source: "From",
		target: "To",
		flow: "Flow",
		period: "Period",
		open: "Open",
		close: "Close",
		change: "Change",
	},
	"pt-BR": {
		high: "Alto",
		low: "Baixo",
		empty: "Ainda sem dados",
		loading: "Carregando gráfico",
		legend: "Legenda",
		error: "Não foi possível carregar o gráfico",
		retry: "Tentar de novo",
		funnel: "Gráfico de funil",
		treemap: "Treemap",
		sankey: "Gráfico de fluxo",
		candlestick: "Gráfico de candles",
		stage: "Etapa",
		item: "Item",
		value: "Valor",
		share: "Participação",
		source: "De",
		target: "Para",
		flow: "Fluxo",
		period: "Período",
		open: "Abertura",
		close: "Fechamento",
		change: "Variação",
	},
});
