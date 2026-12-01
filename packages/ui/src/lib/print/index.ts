// ─── @codeatlasdev/ui/print ───────────────────────────────────────────────────
// A canvas to a ZPL raster label: millimetres to dots, dithering, `^GFA`, and a preview PNG from the same
// bytes. No dependency, no DOM beyond the canvas you hand in (Konva, OffscreenCanvas, a test double).

export type {
	CanvasLike,
	Dither,
	LabelMedia,
	LabelMethod,
	LabelOptions,
	LabelRaster,
	PixelSource,
} from "./zpl.js";
export {
	DEFAULT_DPI,
	mmToDots,
	PrintError,
	previewLabel,
	rasterHash,
	rasterize,
	rasterToPng,
	toZplRaster,
} from "./zpl.js";
