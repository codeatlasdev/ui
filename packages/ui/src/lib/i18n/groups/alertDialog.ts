import { defineGroup } from "../catalog.js";

export const alertDialog = defineGroup("alertDialog", {
	en: {
		confirm: "Confirm",
		cancel: "Cancel",
		typeToConfirm: (text: string) => `Type ${text} to confirm`,
	},
	"pt-BR": {
		confirm: "Confirmar",
		cancel: "Cancelar",
		typeToConfirm: (text) => `Digite ${text} para confirmar`,
	},
});
