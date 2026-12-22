import { defineGroup } from "../catalog.js";

// DictationButton (#2351).
export const dictation = defineGroup("dictation", {
	en: {
		label: "Dictate",
		denied: "Microphone access is blocked. Allow it in the browser's site settings.",
		failed: "Dictation failed. Try again.",
	},
	"pt-BR": {
		label: "Ditar",
		denied: "O acesso ao microfone está bloqueado. Libere nas configurações do site no navegador.",
		failed: "O ditado falhou. Tente de novo.",
	},
});
