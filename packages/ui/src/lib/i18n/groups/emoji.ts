import { defineGroup } from "../catalog.js";

export const emoji = defineGroup("emoji", {
	en: {
		/** Accessible name of the picker and of the button that opens it. */
		label: "Emoji picker",
		open: "Add emoji",
		search: "Search emoji",
		searchPlaceholder: "Search",
		grid: "Emoji",
		categories: "Categories",
		results: "Search results",
		recents: "Recently used",
		custom: "Custom",
		loading: "Loading emoji…",
		empty: (q: string) => `No emoji for “${q}”`,
		found: (n: number) => `${n} found`,
		tone: "Skin tone",
		tones: ["Default", "Light", "Medium-light", "Medium", "Medium-dark", "Dark"],
	},
	"pt-BR": {
		label: "Seletor de emojis",
		open: "Adicionar emoji",
		search: "Buscar emoji",
		searchPlaceholder: "Buscar",
		grid: "Emojis",
		categories: "Categorias",
		results: "Resultados da busca",
		recents: "Usados recentemente",
		custom: "Personalizados",
		loading: "Carregando emojis…",
		empty: (q: string) => `Nenhum emoji para “${q}”`,
		found: (n: number) => `${n} ${n === 1 ? "emoji encontrado" : "emojis encontrados"}`,
		tone: "Tom de pele",
		tones: ["Padrão", "Claro", "Médio-claro", "Médio", "Médio-escuro", "Escuro"],
	},
});
