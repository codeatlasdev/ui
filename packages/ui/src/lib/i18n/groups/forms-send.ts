import { defineGroup } from "../catalog.js";

/**
 * The part of the `forms` group that `enhanceForm` reads, under the same id, so an override of
 * `forms.formSent` reaches both. `forms.ts` spreads it into the full group; it is not in `index.ts`.
 * A static page that imports `enhanceForm` ships these strings and not the fields' own (phone, CEP, money).
 */
export const formsSend = defineGroup("forms", {
	en: {
		/** Heading of FormErrorSummary: how many fields to fix. */
		errorSummary: (count: number) => `Fix ${count} ${count === 1 ? "field" : "fields"} to continue`,
		/** `enhanceForm`: a field the browser could not describe. */
		fieldInvalid: "Check this field",
		/** `enhanceForm`: status while the request is in flight, after it succeeded, and when it failed. */
		formSending: "Sending…",
		formSent: "Sent. Thank you!",
		formFailed: "Could not send. Try again.",
		formTooMany: "Too many attempts. Wait a moment and try again.",
		formOffline: "No connection. What you typed is kept; try again.",
	},
	"pt-BR": {
		errorSummary: (count) => `Corrija ${count} ${count === 1 ? "campo" : "campos"} para continuar`,
		fieldInvalid: "Confira este campo",
		formSending: "Enviando…",
		formSent: "Enviado. Obrigado!",
		formFailed: "Não foi possível enviar. Tente de novo.",
		formTooMany: "Muitas tentativas. Aguarde um momento e tente de novo.",
		formOffline: "Sem conexão. O que você digitou foi mantido; tente de novo.",
	},
});
