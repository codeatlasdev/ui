import { defineGroup } from "../catalog.js";

export const timeline = defineGroup("timeline", {
	en: {
		more: (hidden: number) => `Show ${hidden} more`,
		less: "Show less",
	},
	"pt-BR": {
		more: (hidden) => `Mostrar mais ${hidden}`,
		less: "Mostrar menos",
	},
});
