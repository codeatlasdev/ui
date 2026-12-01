import { defineGroup } from "../catalog.js";

// Boundary (#1590): the default empty state and its screen-reader message. The loading name comes from `spinner`, the error from `errorPage`.
export const boundary = defineGroup("boundary", {
	en: {
		emptyTitle: "Nothing here yet",
	},
	"pt-BR": {
		emptyTitle: "Nada por aqui ainda",
	},
});
