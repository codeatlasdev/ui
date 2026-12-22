import { defineGroup } from "../catalog.js";

export const progress = defineGroup("progress", {
	en: {
		target: (value: string, max: string, target: string) => `${value} of ${max}, target ${target}`,
	},
	"pt-BR": {
		target: (value, max, target) => `${value} de ${max}, meta ${target}`,
	},
});
