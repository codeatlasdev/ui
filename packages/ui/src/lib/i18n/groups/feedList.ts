import { defineGroup } from "../catalog.js";

export const feedList = defineGroup("feedList", {
	en: {
		// `shown` is the count as drawn ("99+"), `count` the real one for the plural.
		newItems: (shown: string, count: number) => `${shown} new ${count === 1 ? "item" : "items"}`,
		loadingMore: "Loading more",
		empty: "Nothing here yet",
	},
	"pt-BR": {
		newItems: (shown, count) => `${shown} ${count === 1 ? "novo item" : "novos itens"}`,
		loadingMore: "Carregando mais",
		empty: "Nada por aqui ainda",
	},
});
