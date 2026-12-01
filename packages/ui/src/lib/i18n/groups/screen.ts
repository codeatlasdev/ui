import { defineGroup } from "../catalog.js";

// Screen (#1588): the actions that do not fit the header, and the destructive ones, sit behind one menu.
export const screen = defineGroup("screen", {
	en: {
		/** Name of the menu button that holds the secondary actions that do not fit and every destructive one. */
		more: "More actions",
		/** Name of the group that holds the primary action of a screen on a narrow viewport (the bar at the bottom). */
		actions: "Screen actions",
	},
	"pt-BR": {
		more: "Mais ações",
		actions: "Ações da tela",
	},
});
