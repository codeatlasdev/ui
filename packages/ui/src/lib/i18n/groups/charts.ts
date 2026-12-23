import { defineGroup } from "../catalog.js";

export const charts = defineGroup("charts", {
	en: {
		high: "High",
		low: "Low",
		/** Accessible name of a chart that has no data yet (#1079). */
		empty: "No data yet",
		/** Accessible name of a chart whose data is loading (#1079). */
		loading: "Loading chart",
		/** TrendLine (#1889): the default name, and the image's name with the range and the last value. */
		trend: "Trend",
		trendSummary: (label: string, low: string, high: string, last: string) =>
			`${label}: from ${low} to ${high}, last ${last}`,
		/** ChartCard: accessible name of the series legend, the message of a chart that failed to load, and its retry button. */
		legend: "Legend",
		referenceLine: "Reference line",
		select: "Select a value",
		chart: "Chart",
		/** Caption of a data table that holds only the first rows. */
		firstRows: (name: string, shown: number, total: number) =>
			`${name}: first ${shown} of ${total.toLocaleString("en-US")} rows`,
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
		size: "Size",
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
		trend: "Tendência",
		trendSummary: (label, low, high, last) => `${label}: de ${low} a ${high}, último ${last}`,
		legend: "Legenda",
		referenceLine: "Linha de referência",
		select: "Selecionar um valor",
		chart: "Gráfico",
		firstRows: (name, shown, total) =>
			`${name}: primeiras ${shown} de ${total.toLocaleString("pt-BR")} linhas`,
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
		size: "Tamanho",
		source: "De",
		target: "Para",
		flow: "Fluxo",
		period: "Período",
		open: "Abertura",
		close: "Fechamento",
		change: "Variação",
	},
});
