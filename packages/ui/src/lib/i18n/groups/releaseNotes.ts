import { defineGroup } from "../catalog.js";

export const releaseNotes = defineGroup("releaseNotes", {
	en: {
		whatsNew: "What’s new",
		gotIt: "Got it",
		search: "Search releases",
		empty: "No releases yet",
		noMatch: (query: string) => `No releases match “${query}”`,
		new: "New",
		improved: "Improved",
		fixed: "Fixed",
		removed: "Removed",
	},
	"pt-BR": {
		whatsNew: "Novidades",
		gotIt: "Entendi",
		search: "Buscar versões",
		empty: "Nenhuma versão ainda",
		noMatch: (query: string) => `Nenhuma versão corresponde a “${query}”`,
		new: "Novo",
		improved: "Melhorado",
		fixed: "Corrigido",
		removed: "Removido",
	},
});
