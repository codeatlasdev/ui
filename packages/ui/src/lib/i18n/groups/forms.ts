import { defineGroup } from "../catalog.js";

export const forms = defineGroup("forms", {
	en: {
		phoneIncomplete: "Incomplete phone number",
		cepNotFound: "ZIP code not found",
		cepLookupFailed: "Could not look up the ZIP code",
		moneyNegative: "Negative",
		/** Heading of FormErrorSummary: how many fields to fix. */
		errorSummary: (count: number) => `Fix ${count} ${count === 1 ? "field" : "fields"} to continue`,
	},
	"pt-BR": {
		phoneIncomplete: "Telefone incompleto",
		cepNotFound: "CEP não encontrado",
		cepLookupFailed: "Não foi possível consultar o CEP",
		moneyNegative: "Negativo",
		errorSummary: (count) => `Corrija ${count} ${count === 1 ? "campo" : "campos"} para continuar`,
	},
});
