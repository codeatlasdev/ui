import { defineGroup } from "../catalog.js";

export const kpiCard = defineGroup("kpiCard", {
	en: {
		noData: "No data",
		error: "Could not load",
		retry: "Try again",
		trend: (label: string) => `Trend: ${label}`,
		trendJudged: (label: string, better: boolean) =>
			`Trend: ${label}, ${better ? "better" : "worse"}`,
	},
	"pt-BR": {
		noData: "Sem dados",
		error: "Falha ao carregar",
		retry: "Tentar de novo",
		trend: (label) => `Tendência: ${label}`,
		trendJudged: (label, better) => `Tendência: ${label}, ${better ? "melhor" : "pior"}`,
	},
});
