import { defineGroup } from "../catalog.js";

// FindBar (#2353).
export const findBar = defineGroup("findBar", {
	en: {
		label: "Find",
		count: (n: number, total: number) => `${n} of ${total}`,
		none: "No results",
		next: "Next match",
		previous: "Previous match",
		close: "Close find",
	},
	"pt-BR": {
		label: "Localizar",
		count: (n: number, total: number) => `${n} de ${total}`,
		none: "Nenhum resultado",
		next: "Próxima ocorrência",
		previous: "Ocorrência anterior",
		close: "Fechar a busca",
	},
});
