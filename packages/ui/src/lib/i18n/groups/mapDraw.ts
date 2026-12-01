import { defineGroup } from "../catalog.js";

export const mapDraw = defineGroup("mapDraw", {
	en: {
		hint: "Drawing a shape. Click the map, or press Enter to add a vertex at the center. Backspace removes the last vertex, Shift+Enter finishes, Escape cancels.",
		vertexAdded: (n: number) => `Vertex ${n} added`,
		vertexRemoved: (n: number) => `Vertex removed, ${n} left`,
		finished: (n: number) => `Shape finished with ${n} vertices`,
		cancelled: "Drawing cancelled",
	},
	"pt-BR": {
		hint: "Desenhando uma forma. Clique no mapa, ou pressione Enter para adicionar um vértice no centro. Backspace remove o último vértice, Shift+Enter conclui, Escape cancela.",
		vertexAdded: (n) => `Vértice ${n} adicionado`,
		vertexRemoved: (n) => `Vértice removido, restam ${n}`,
		finished: (n) => `Forma concluída com ${n} vértices`,
		cancelled: "Desenho cancelado",
	},
});
