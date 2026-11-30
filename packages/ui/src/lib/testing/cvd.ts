/**
 * Colour-vision deficiency simulation (#829): Machado, Oliveira and Fernandes 2009, severity 1, applied in
 * linear sRGB. `protan` (no L cones), `deutan` (no M cones), `tritan` (no S cones). For a check that a pair of
 * colours still differs: compare the OKLab lightness of the simulated colours, since hue collapses.
 */
export type CvdType = "protan" | "deutan" | "tritan";

const MACHADO: Record<CvdType, readonly (readonly [number, number, number])[]> = {
	protan: [
		[0.152286, 1.052583, -0.204868],
		[0.114503, 0.786281, 0.099216],
		[-0.003882, -0.048116, 1.051998],
	],
	deutan: [
		[0.367322, 0.860646, -0.227968],
		[0.280085, 0.672501, 0.047413],
		[-0.01182, 0.04294, 0.968881],
	],
	tritan: [
		[1.255528, -0.076749, -0.178779],
		[-0.078411, 0.930809, 0.147602],
		[0.004733, 0.691367, 0.3039],
	],
};

const toLinear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const toEncoded = (v: number) => {
	const c = Math.min(1, Math.max(0, v));
	return c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055;
};

/** `#rrggbb` as seen with the deficiency, as `#rrggbb`. */
export function simulateCvd(hex: string, type: CvdType): string {
	const rgb = [1, 3, 5].map((i) => toLinear(Number.parseInt(hex.slice(i, i + 2), 16) / 255));
	return `#${MACHADO[type]
		.map((row) => toEncoded(row[0] * rgb[0] + row[1] * rgb[1] + row[2] * rgb[2]))
		.map((v) =>
			Math.round(v * 255)
				.toString(16)
				.padStart(2, "0")
		)
		.join("")}`;
}
