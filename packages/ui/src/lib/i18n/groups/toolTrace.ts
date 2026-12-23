import { defineGroup } from "../catalog.js";

// ToolTrace and the stopped state of ToolCallCard (#2352).
export const toolTrace = defineGroup("toolTrace", {
	en: {
		cancelled: "Stopped",
		/** Which step the collapsed row shows. */
		step: (n: number, total: number) => `${n} of ${total}`,
	},
	"pt-BR": {
		cancelled: "Interrompida",
		step: (n: number, total: number) => `${n} de ${total}`,
	},
});
