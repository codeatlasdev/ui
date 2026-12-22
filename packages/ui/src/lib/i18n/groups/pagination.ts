import { defineGroup } from "../catalog.js";

export const pagination = defineGroup("pagination", {
	en: {
		previous: "Previous page",
		next: "Next page",
		page: (n: number) => `Page ${n}`,
	},
	"pt-BR": {
		previous: "Página anterior",
		next: "Próxima página",
		page: (n: number) => `Página ${n}`,
	},
});
