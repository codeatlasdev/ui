import { defineGroup } from "../catalog.js";

export const activityStrip = defineGroup("activityStrip", {
	en: {
		name: "Activity",
		above: "Above the axis",
		below: "Below the axis",
		gain: "Positive",
		loss: "Negative",
		total: (name: string, value: string) => `${name}: ${value} in total`,
		peak: (label: string, value: string) => `Highest at ${label}: ${value}`,
		target: (value: string) => `target ${value}`,
		future: "not yet",
		empty: "No activity yet",
		loading: "Loading activity",
	},
	"pt-BR": {
		name: "Atividade",
		above: "Acima do eixo",
		below: "Abaixo do eixo",
		gain: "Positivo",
		loss: "Negativo",
		total: (name, value) => `${name}: ${value} no total`,
		peak: (label, value) => `Maior valor em ${label}: ${value}`,
		target: (value) => `meta ${value}`,
		future: "ainda por vir",
		empty: "Ainda sem atividade",
		loading: "Carregando atividade",
	},
});
