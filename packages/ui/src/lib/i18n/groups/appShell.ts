import { defineGroup } from "../catalog.js";

export const appShell = defineGroup("appShell", {
	en: {
		moduleNavigation: "Module navigation",
		sectionNavigation: "Section navigation",
		unread: (count: number) => `${count} unread`,
		new: "New",
		/** Name of the bottom-nav tab that opens the sheet with the modules that do not fit. */
		more: "More",
		/** Name of the close button of the built-in "More" dialog. */
		closeMore: "Close",
		/** Appended (visually hidden) to a "More" row that opens in a new tab. */
		newTab: "opens in a new tab",
		openNavigation: "Open navigation",
		closeNavigation: "Close navigation",
		toggleSidebar: "Open or close the sidebar",
		resizePanel: "Resize navigation panel",
		/** Name of the close button of a `panelOverride`; `label` is its title. */
		closePanel: (label: string) => `Close ${label}`,
		/** Name of the "…" button of a panel item; `label` is the item label. */
		itemActions: (label: string) => `Actions for ${label}`,
		/** Name of the drag handle of a panel item when the list can be reordered. */
		moveItem: (label: string) => `Move ${label}`,
	},
	"pt-BR": {
		moduleNavigation: "Navegação de módulos",
		sectionNavigation: "Navegação da seção",
		unread: (count) => `${count} ${count === 1 ? "não lida" : "não lidas"}`,
		new: "Novo",
		more: "Mais",
		closeMore: "Fechar",
		newTab: "abre em uma nova aba",
		openNavigation: "Abrir navegação",
		closeNavigation: "Fechar navegação",
		toggleSidebar: "Abrir ou fechar a barra lateral",
		resizePanel: "Redimensionar painel de navegação",
		closePanel: (label) => `Fechar ${label}`,
		itemActions: (label) => `Ações de ${label}`,
		moveItem: (label) => `Mover ${label}`,
	},
});
