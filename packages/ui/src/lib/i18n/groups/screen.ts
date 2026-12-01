import { defineGroup } from "../catalog.js";

// Screen (#1588, #1589): the actions that do not fit the header, and the destructive ones, sit behind one menu; the panes of a recipe are named.
export const screen = defineGroup("screen", {
	en: {
		/** Name of the menu button that holds the secondary actions that do not fit and every destructive one. */
		more: "More actions",
		/** Name of the group that holds the primary action of a screen on a narrow viewport (the bar at the bottom). */
		actions: "Screen actions",
		/** Name of the supporting pane (properties, summary, preview, help) beside the main content. */
		aside: "Details",
		/** Name of the third pane (activity, comments, history). */
		feed: "Activity",
	},
	"pt-BR": {
		more: "Mais ações",
		actions: "Ações da tela",
		aside: "Detalhes",
		feed: "Atividade",
	},
});
