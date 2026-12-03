// The status tones and the error fill of styles/tokens.css, for the code that measures or derives from them before any
// stylesheet exists (preset generation, build-time contrast findings). tokens.css is what the browser reads; this is
// its copy for TypeScript, and `tests/semantic-tones.test.ts` fails when the two differ. No imports.

export interface Lch {
	l: number;
	c: number;
	h: number;
}

/** `--ca-semantic-<tone>` per scheme. */
export const SEMANTIC_TONES = {
	light: {
		"--ca-semantic-success": { l: 0.44, c: 0.155, h: 150 },
		"--ca-semantic-warning": { l: 0.51, c: 0.155, h: 88 },
		"--ca-semantic-info": { l: 0.47, c: 0.14, h: 235 },
		"--ca-semantic-error": { l: 0.52, c: 0.2, h: 22 },
	},
	dark: {
		"--ca-semantic-success": { l: 0.86, c: 0.165, h: 150 },
		"--ca-semantic-warning": { l: 0.86, c: 0.155, h: 88 },
		"--ca-semantic-info": { l: 0.74, c: 0.145, h: 235 },
		"--ca-semantic-error": { l: 0.77, c: 0.19, h: 22 },
	},
} as const satisfies Record<"light" | "dark", Record<string, Lch>>;

/** `--ca-semantic-error-fill`: the same in both schemes. */
export const ERROR_FILL: Lch = { l: 0.52, c: 0.2, h: 22 };

/** `oklch(L C H)` for a tone. */
export const oklchCss = ({ l, c, h }: Lch): string => `oklch(${l} ${c} ${h})`;
