import { defineGroup } from "../catalog.js";

export const kpiCard = defineGroup("kpiCard", {
	en: {
		noData: "No data",
		trend: (label: string) => `Trend: ${label}`,
		trendJudged: (label: string, better: boolean) =>
			`Trend: ${label}, ${better ? "better" : "worse"}`,
	},
	"pt-BR": {
		noData: "Sem dados",
		trend: (label) => `Tendência: ${label}`,
		trendJudged: (label, better) => `Tendência: ${label}, ${better ? "melhor" : "pior"}`,
	},
});
