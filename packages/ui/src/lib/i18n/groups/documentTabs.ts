import { defineGroup } from "../catalog.js";

export const documentTabs = defineGroup("documentTabs", {
	en: {
		/** The overflow menu's button, listing every open tab. */
		allTabs: "All tabs",
		/** Joined to a tab's name: "notes.md, unsaved changes". */
		unsaved: "unsaved changes",
		busy: "working",
		pinned: "pinned",
		/** Keyboard help read with each tab; only the parts the strip supports are joined. */
		hintClose: "Delete closes the tab.",
		hintMove: "Alt and the arrow keys move it.",
		hintRename: "F2 renames it.",
		/** Name of the rename field; `label` is the tab's current name. */
		rename: (label: string) => `Rename ${label}`,
		/** Spoken after a keyboard move: "notes.md moved to position 2 of 5." */
		moved: (label: string, position: number, total: number) =>
			`${label} moved to position ${position} of ${total}.`,
	},
	"pt-BR": {
		allTabs: "Todas as abas",
		unsaved: "alterações não salvas",
		busy: "em andamento",
		pinned: "fixada",
		hintClose: "Delete fecha a aba.",
		hintMove: "Alt e as setas a movem.",
		hintRename: "F2 a renomeia.",
		rename: (label) => `Renomear ${label}`,
		moved: (label, position, total) => `${label} movida para a posição ${position} de ${total}.`,
	},
});
