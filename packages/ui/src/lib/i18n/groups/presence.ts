import { defineGroup } from "../catalog.js";

// PresenceDot and PresenceList (#1160).
export const presence = defineGroup("presence", {
	en: {
		state: { online: "Online", idle: "Away", offline: "Offline" },
		people: "People",
		empty: "Nobody here yet",
	},
	"pt-BR": {
		state: { online: "Online", idle: "Ausente", offline: "Offline" },
		people: "Pessoas",
		empty: "Ninguém por aqui ainda",
	},
});
