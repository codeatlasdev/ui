import { defineGroup } from "../catalog.js";

// ImageCrop (#1217). `focal` is spoken as the frame's position, in percent of the way across the picture.
export const imageCrop = defineGroup("imageCrop", {
	en: {
		frame: "Crop frame. Arrow keys move it.",
		focal: (x: number, y: number) => `Focal point ${x}% x, ${y}% y`,
		confirm: "Crop",
		keep: "Keep and use focal point",
		loading: "Loading picture…",
		error: "The picture could not be loaded or cropped",
		hint: "Drag the frame or use the arrow keys.",
		saved: "Crop ready",
	},
	"pt-BR": {
		frame: "Moldura de recorte. As setas movem.",
		focal: (x: number, y: number) => `Ponto focal ${x}% x, ${y}% y`,
		confirm: "Cortar",
		keep: "Manter e usar ponto focal",
		loading: "Carregando imagem…",
		error: "Não foi possível carregar ou cortar a imagem",
		hint: "Arraste a moldura ou use as setas.",
		saved: "Recorte pronto",
	},
});
