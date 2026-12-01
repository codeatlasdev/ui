import { defineGroup } from "../catalog.js";

export const forms = defineGroup("forms", {
	en: {
		phoneIncomplete: "Incomplete phone number",
		cepNotFound: "ZIP code not found",
		cepLookupFailed: "Could not look up the ZIP code",
		moneyNegative: "Negative",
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
		phoneIncomplete: "Telefone incompleto",
		cepNotFound: "CEP não encontrado",
		cepLookupFailed: "Não foi possível consultar o CEP",
		moneyNegative: "Negativo",
		errorSummary: (count) => `Corrija ${count} ${count === 1 ? "campo" : "campos"} para continuar`,
		fieldInvalid: "Confira este campo",
		formSending: "Enviando…",
		formSent: "Enviado. Obrigado!",
		formFailed: "Não foi possível enviar. Tente de novo.",
		formTooMany: "Muitas tentativas. Aguarde um momento e tente de novo.",
		formOffline: "Sem conexão. O que você digitou foi mantido; tente de novo.",
	},
});
