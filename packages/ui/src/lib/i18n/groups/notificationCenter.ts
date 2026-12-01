import { defineGroup } from "../catalog.js";

export const notificationCenter = defineGroup("notificationCenter", {
	en: {
		tabs: "Filter notifications",
		all: "All",
		unread: "Unread",
		archived: "Archived",
		archive: (title: string) => `Archive ${title}`,
		allCaughtUp: "You are all caught up",
		nothingArchived: "Nothing archived",
	},
	"pt-BR": {
		tabs: "Filtrar notificações",
		all: "Todas",
		unread: "Não lidas",
		archived: "Arquivadas",
		archive: (title) => `Arquivar ${title}`,
		allCaughtUp: "Você está em dia",
		nothingArchived: "Nada arquivado",
	},
});
