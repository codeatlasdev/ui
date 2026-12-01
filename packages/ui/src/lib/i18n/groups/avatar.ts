import { defineGroup } from "../catalog.js";

export const avatar = defineGroup("avatar", {
	en: {
		status: { online: "Online", offline: "Offline", away: "Away", busy: "Busy" },
		/** Name of the ring an `Avatar speaking` draws. */
		speaking: "Speaking",
	},
	"pt-BR": {
		status: { online: "Online", offline: "Offline", away: "Ausente", busy: "Ocupado" },
		speaking: "Falando",
	},
});
