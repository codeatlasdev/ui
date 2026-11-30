import { defineGroup } from "../catalog.js";

export const autosave = defineGroup("autosave", {
	en: {
		/** Status while a save is pending. */
		saving: "Saving…",
		/** Status once the last save went through. */
		saved: "Saved",
		/** Error text when `onsave` rejects or resolves `false`; the typed text is kept. */
		error: "Could not save. Your text is still here.",
		/** Button that saves the kept text again. */
		retry: "Try again",
	},
	"pt-BR": {
		saving: "Salvando…",
		saved: "Salvo",
		error: "Não foi possível salvar. O texto continua aqui.",
		retry: "Tentar de novo",
	},
});
