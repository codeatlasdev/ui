import { defineGroup } from "../catalog.js";

export const rail = defineGroup("rail", {
	en: {
		unread: "unread",
		muted: "muted",
		mentions: (count: number) => `${count} ${count === 1 ? "mention" : "mentions"}`,
	},
	"pt-BR": {
		unread: "não lido",
		muted: "silenciado",
		mentions: (count) => `${count} ${count === 1 ? "menção" : "menções"}`,
	},
});
