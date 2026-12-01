import { defineGroup } from "../catalog.js";

/** Text of the opt-in `TopNav` and `ActionBar`; kept out of `appShell`, which every shell bundles. */
export const shellBar = defineGroup("shellBar", {
	en: {
		/** Name of the top bar's "More" button when modules inside it carry markers: `text` is the sum, capped ("99+"). */
		moreUnread: (text: string, _count: number) => `More, ${text} unread`,
		/** Name of the "…" button of `ActionBar`, which holds the actions that did not fit. */
		moreActions: "More actions",
	},
	"pt-BR": {
		moreUnread: (text, count) => `Mais, ${text} ${count === 1 ? "não lida" : "não lidas"}`,
		moreActions: "Mais ações",
	},
});
