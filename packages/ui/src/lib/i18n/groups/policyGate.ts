import { defineGroup } from "../catalog.js";

// PolicyGate (#1164).
export const policyGate = defineGroup("policyGate", {
	en: {
		title: "Before you continue",
		accept: "Accept and continue",
		decline: "Not now",
		failed: "We could not save your acceptance. Try again.",
	},
	"pt-BR": {
		title: "Antes de continuar",
		accept: "Aceitar e continuar",
		decline: "Agora não",
		failed: "Não foi possível salvar o seu aceite. Tente novamente.",
	},
});
