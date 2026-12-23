import { defineGroup } from "../catalog.js";

// MatrixGrid (#2538): what a tone is called in a cell with no text and no legend.
export const matrixGrid = defineGroup("matrixGrid", {
	en: {
		neutral: "Neutral",
		success: "Success",
		warning: "Warning",
		error: "Error",
		info: "Information",
		brand: "Highlight",
	},
	"pt-BR": {
		neutral: "Neutro",
		success: "Sucesso",
		warning: "Atenção",
		error: "Erro",
		info: "Informação",
		brand: "Destaque",
	},
});
