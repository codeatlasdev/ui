import { defineGroup } from "../catalog.js";

// What a list that loads pages says when it cannot go on by itself (#2816).
export const pageLoad = defineGroup("pageLoad", {
	en: {
		failed: "Couldn't load more",
		retry: "Retry",
		more: "Load more",
	},
	"pt-BR": {
		failed: "Não foi possível carregar mais",
		retry: "Tentar novamente",
		more: "Carregar mais",
	},
});
