import { defineGroup } from "../catalog.js";

export const rangeHistogram = defineGroup("rangeHistogram", {
	en: {
		name: "Range",
		summary: (from: number, to: number, count: number, total: string) =>
			`Bars ${from} to ${to} of ${count} selected, ${total} in total`,
	},
	"pt-BR": {
		name: "Intervalo",
		summary: (from, to, count, total) =>
			`Barras ${from} a ${to} de ${count} selecionadas, ${total} no total`,
	},
});
