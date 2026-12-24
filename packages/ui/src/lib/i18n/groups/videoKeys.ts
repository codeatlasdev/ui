import { defineGroup } from "../catalog.js";

// The key list of a VideoPlayer (`media/extras`): its own group, so the player does not carry it.
export const videoKeys = defineGroup("videoKeys", {
	en: {
		title: "Keyboard shortcuts",
		close: "Close shortcuts",
		space: "Space",
		skip: "Back or forward 5 seconds",
		chapters: "On the progress bar: chapter or 10 seconds",
	},
	"pt-BR": {
		title: "Atalhos do teclado",
		close: "Fechar atalhos",
		space: "Espaço",
		skip: "Voltar ou avançar 5 segundos",
		chapters: "Na barra de progresso: capítulo ou 10 segundos",
	},
});
