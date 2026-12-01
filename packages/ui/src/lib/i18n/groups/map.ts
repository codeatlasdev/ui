import { defineGroup } from "../catalog.js";

export const map = defineGroup("map", {
	en: {
		region: "Map",
		controls: "Map controls",
		zoomIn: "Zoom in",
		zoomOut: "Zoom out",
		resetNorth: "Reset north",
		locate: "Show my location",
		locateFailed: "Could not get your location",
		drawHint:
			"Drawing a shape. Click the map, or press Enter to add a vertex at the center. Backspace removes the last vertex, Shift+Enter finishes, Escape cancels.",
		vertexAdded: (n: number) => `Vertex ${n} added`,
		vertexRemoved: (n: number) => `Vertex removed, ${n} left`,
		drawFinished: (n: number) => `Shape finished with ${n} vertices`,
		drawCancelled: "Drawing cancelled",
	},
	"pt-BR": {
		region: "Mapa",
		controls: "Controles do mapa",
		zoomIn: "Aproximar",
		zoomOut: "Afastar",
		resetNorth: "Voltar ao norte",
		locate: "Mostrar minha localização",
		locateFailed: "Não foi possível obter sua localização",
		drawHint:
			"Desenhando uma forma. Clique no mapa, ou pressione Enter para adicionar um vértice no centro. Backspace remove o último vértice, Shift+Enter conclui, Escape cancela.",
		vertexAdded: (n) => `Vértice ${n} adicionado`,
		vertexRemoved: (n) => `Vértice removido, restam ${n}`,
		drawFinished: (n) => `Forma concluída com ${n} vértices`,
		drawCancelled: "Desenho cancelado",
	},
});
