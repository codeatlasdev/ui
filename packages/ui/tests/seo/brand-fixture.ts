import { type BrandInput, defineBrand } from "../../src/lib/brand-model.js";

/** Two letters (the first with a hole) and five bars: the shape of a real wordmark. */
export const brandInput: BrandInput = {
	name: "Acme",
	mark: {
		viewBox: "0 0 100 80",
		glyphs: [
			{ d: "M0 0h30v60H0zM8 8v44h14V8z", role: "letter", order: 0, fillRule: "evenodd" },
			{ d: "M40 0h30v60H40z", role: "letter", order: 1 },
			...[0, 1, 2, 3, 4].map((i) => ({
				d: `M${i * 20} 66h14v14H${i * 20}z`,
				role: "bar" as const,
				order: i,
			})),
		],
	},
	colors: {
		light: { ink: "#111111", spark: "#c2410c" },
		dark: { ink: "#f5f5f5", spark: "#fb923c" },
	},
	canvas: { light: "#F4EDE2", dark: "#100E0C" },
};

export const brand = defineBrand(brandInput);
