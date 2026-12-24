import { defineGroup } from "../catalog.js";

export const progress = defineGroup("progress", {
	en: {
		target: (value: string, max: string, target: string) => `${value} of ${max}, target ${target}`,
		over: (value: string, max: string) => `${value} of ${max}`,
		ahead: "target reached",
		"on-pace": "on pace",
		behind: "behind pace",
	},
	"pt-BR": {
		target: (value, max, target) => `${value} de ${max}, meta ${target}`,
		over: (value, max) => `${value} de ${max}`,
		ahead: "meta atingida",
		"on-pace": "no ritmo",
		behind: "abaixo do ritmo",
	},
});
