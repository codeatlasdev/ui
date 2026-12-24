import { defineGroup } from "../catalog.js";

export const orgChart = defineGroup("orgChart", {
	en: {
		empty: "Nobody here yet",
		loading: "Loading the chart",
		zoom: "Zoom",
		zoomIn: "Zoom in",
		zoomOut: "Zoom out",
		fit: "Fit",
		reports: (n: number) => `${n} below`,
		expand: "Show the team",
		collapse: "Hide the team",
	},
	"pt-BR": {
		empty: "Ninguém por aqui ainda",
		loading: "Carregando o organograma",
		zoom: "Zoom",
		zoomIn: "Aproximar",
		zoomOut: "Afastar",
		fit: "Ajustar",
		reports: (n) => `${n} abaixo`,
		expand: "Mostrar a equipe",
		collapse: "Ocultar a equipe",
	},
});
