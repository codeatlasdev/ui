import { defineGroup } from "../catalog.js";

export const displayOptions = defineGroup("displayOptions", {
	en: {
		/** Name of the trigger button and of the popover or sheet. */
		title: "Display options",
		/** Read after the button name while the view differs from the default. */
		modified: "Options changed",
		reset: "Reset to default",
		saveDefault: "Save as default",
		/** Reverses a sort: pressed means reversed. */
		reverse: "Reverse order",
		/** Hint on the layout row: "Press ⌘B". */
		layoutHint: (keys: string) => `Press ${keys} to switch`,
	},
	"pt-BR": {
		title: "Opções de exibição",
		modified: "Opções alteradas",
		reset: "Redefinir",
		saveDefault: "Salvar como padrão",
		reverse: "Inverter ordem",
		layoutHint: (keys) => `Pressione ${keys} para alternar`,
	},
});
