import { defineGroup } from "../catalog.js";

export const offlinePage = defineGroup("offlinePage", {
	en: {
		offlineTitle: "You are offline",
		offlineHint: "This page needs a connection. It opens by itself when you are back online.",
		serverTitle: "We cannot reach the server",
		serverHint: "Your internet works; the server does not answer. Trying again by itself.",
		retry: "Try again",
	},
	"pt-BR": {
		offlineTitle: "Você está sem internet",
		offlineHint: "Esta página precisa de conexão. Ela abre sozinha quando você voltar.",
		serverTitle: "Não conseguimos falar com o servidor",
		serverHint: "Sua internet funciona; o servidor não responde. Tentando de novo sozinho.",
		retry: "Tentar de novo",
	},
});
