import { defineGroup } from "../catalog.js";

/** The closed `AgentWindow`: all a page pays for before the chat is opened. */
export const agentLauncher = defineGroup("agentLauncher", {
	en: {
		assistant: "Assistant",
		open: "Open assistant",
		done: "Answer ready",
		waiting: "Approval waiting",
		error: "Something went wrong",
		failed: "The assistant could not be loaded. Try again.",
	},
	"pt-BR": {
		assistant: "Assistente",
		open: "Abrir assistente",
		done: "Resposta pronta",
		waiting: "Aprovação pendente",
		error: "Algo deu errado",
		failed: "Não foi possível carregar o assistente. Tente de novo.",
	},
});
