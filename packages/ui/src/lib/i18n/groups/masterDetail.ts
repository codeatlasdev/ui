import { defineGroup } from "../catalog.js";

export const masterDetail = defineGroup("masterDetail", {
	en: {
		back: "Back",
		resize: "Resize list",
		closeAside: "Close panel",
		/** Name of the detail pane when `detailTitle` is empty (wide, no row selected). */
		detail: "Detail",
		/** Name of the aside when `asideTitle` is empty. */
		aside: "Side panel",
	},
	"pt-BR": {
		back: "Voltar",
		resize: "Redimensionar lista",
		closeAside: "Fechar painel",
		detail: "Detalhe",
		aside: "Painel lateral",
	},
});
