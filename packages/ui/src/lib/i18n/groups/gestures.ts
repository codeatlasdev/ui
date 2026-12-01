import { defineGroup } from "../catalog.js";

// PullToRefresh (#1106) and the undo toast of `undoable` (#1132).
export const gestures = defineGroup("gestures", {
	en: {
		refresh: "Refresh",
		refreshing: "Refreshing…",
		undo: "Undo",
	},
	"pt-BR": {
		refresh: "Atualizar",
		refreshing: "Atualizando…",
		undo: "Desfazer",
	},
});
