import { defineGroup } from "../catalog.js";

export const mapDraw = defineGroup("mapDraw", {
	en: {
		hint: "Drawing a shape. Click the map, or press Enter to add a vertex at the center. Backspace removes the last vertex, Shift+Enter finishes, Escape cancels.",
		vertexAdded: (n: number) => `Vertex ${n} added`,
		vertexRemoved: (n: number) => `Vertex removed, ${n} left`,
		finished: (n: number) => `Shape finished with ${n} vertices`,
		cancelled: "Drawing cancelled",
		editHint:
			"Editing a shape. Drag a vertex or a midpoint with the pointer. With the keyboard: PageDown and PageUp select a vertex, arrow keys move it (Shift for fine steps), Enter adds a vertex after it, Delete or Backspace removes it, Shift+Enter finishes, Escape restores the shape.",
		selected: (n: number, total: number) => `Vertex ${n} of ${total}`,
		moved: (n: number) => `Vertex ${n} moved`,
		inserted: (n: number) => `Vertex ${n} inserted`,
		minimum: (n: number) => `A polygon needs at least ${n} vertices`,
	},
	"pt-BR": {
		hint: "Desenhando uma forma. Clique no mapa, ou pressione Enter para adicionar um vértice no centro. Backspace remove o último vértice, Shift+Enter conclui, Escape cancela.",
		vertexAdded: (n) => `Vértice ${n} adicionado`,
		vertexRemoved: (n) => `Vértice removido, restam ${n}`,
		finished: (n) => `Forma concluída com ${n} vértices`,
		cancelled: "Desenho cancelado",
		editHint:
			"Editando uma forma. Arraste um vértice ou um ponto médio com o ponteiro. Pelo teclado: PageDown e PageUp selecionam um vértice, as setas o movem (Shift para passos finos), Enter adiciona um vértice depois dele, Delete ou Backspace o remove, Shift+Enter conclui, Escape restaura a forma.",
		selected: (n, total) => `Vértice ${n} de ${total}`,
		moved: (n) => `Vértice ${n} movido`,
		inserted: (n) => `Vértice ${n} inserido`,
		minimum: (n) => `Um polígono precisa de pelo menos ${n} vértices`,
	},
});
