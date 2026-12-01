import { defineGroup } from "../catalog.js";

// TrackPreview (#1218). The area is spoken in the picture's own pixels, the unit a receiving screen shows.
export const screenCapture = defineGroup("screenCapture", {
	en: {
		preview: "Screen preview",
		region: "Area to show. Arrow keys move it, Shift moves it ten times as far.",
		area: (w: number, h: number, x: number, y: number) => `Area ${w} x ${h} px at x ${x}, y ${y}`,
		waiting: "Waiting for a screen capture…",
	},
	"pt-BR": {
		preview: "Prévia da tela",
		region: "Área a exibir. As setas movem, com Shift movem dez vezes mais.",
		area: (w: number, h: number, x: number, y: number) => `Área ${w} x ${h} px em x ${x}, y ${y}`,
		waiting: "Aguardando a captura de tela…",
	},
});
