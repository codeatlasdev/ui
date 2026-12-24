import { defineGroup } from "../catalog.js";

export const chatExtra = defineGroup("chatExtra", {
	en: {
		week: "Last 7 days",
		noMatch: "No conversations match your search",
		retryIn: (s: number) => `Trying again in ${s} s.`,
	},
	"pt-BR": {
		week: "Últimos 7 dias",
		noMatch: "Nenhuma conversa encontrada na busca",
		retryIn: (s: number) => `Nova tentativa em ${s} s.`,
	},
});
