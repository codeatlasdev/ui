import { defineGroup } from "../catalog.js";

/** The image and variable controls of `BlockEditor`. */
export const blockFields = defineGroup("blockFields", {
	en: {
		variables: "Variables you can insert",
		upload: "Upload image",
		uploadFor: (field: string) => `Upload image: ${field}`,
		uploading: "Uploading…",
		uploadFailed: "The upload failed.",
		uploadRetry: "Try again",
	},
	"pt-BR": {
		variables: "Variáveis que você pode inserir",
		upload: "Enviar imagem",
		uploadFor: (field) => `Enviar imagem: ${field}`,
		uploading: "Enviando…",
		uploadFailed: "O envio falhou.",
		uploadRetry: "Tentar de novo",
	},
});
