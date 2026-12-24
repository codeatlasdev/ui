import { defineGroup } from "../catalog.js";

export const floatingWindow = defineGroup("floatingWindow", {
	en: {
		close: "Close",
		minimize: "Minimize",
		restore: "Restore",
		expand: "Expand",
		collapse: "Exit expanded view",
		dock: "Dock to the side",
		undock: "Float",
		keys: "Alt and the arrow keys move the window; with Shift they resize it.",
	},
	"pt-BR": {
		close: "Fechar",
		minimize: "Minimizar",
		restore: "Restaurar",
		expand: "Expandir",
		collapse: "Sair da visão expandida",
		dock: "Fixar na lateral",
		undock: "Soltar",
		keys: "Alt e as setas movem a janela; com Shift, redimensionam.",
	},
});
