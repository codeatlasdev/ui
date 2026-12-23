// Read by the contrast matrix test, with `contrast-pairs.ts`.

/**
 * Public colour tokens that carry no contrast guarantee, each with the reason. A new public colour token is in
 * `CONTRAST_PAIRS` or here, or the matrix test fails.
 */
export const DECORATIVE_TOKENS: Readonly<Record<string, string>> = {
	"--ca-highlight-bg":
		"A theme role, unset in the stylesheet: the build measures a hand-set pair (contrast.ts).",
	"--ca-highlight-fg": "The text of `--ca-highlight-bg`, measured with it.",
	"--ca-action-disabled":
		"Disabled-state tint kept for existing themes; the label is --ca-text-disabled.",
	"--ca-brand-main":
		"The raw brand seed (accents, glows): text uses --ca-brand-text, fills --ca-brand-fill.",
	"--ca-brand-light": "Brand tone for charts and gradients, never carries text.",
	"--ca-brand-dark": "Brand tone for charts and gradients, never carries text.",
	"--ca-glass-bg":
		"Glass tint over a blurred backdrop; text on glass uses the surface pairs (blur is dropped under reduced transparency).",
	"--ca-glass-border": "Hairline of a glass panel, never the only edge of a control.",
	"--ca-glass-highlight": "Specular highlight of a material.",
	"--ca-glass-rim": "Specular rim of a material.",
	"--ca-glass-tint": "Material tint over a backdrop.",
	"--ca-glass-tint-chrome": "Material tint over a backdrop.",
	"--ca-glass-tint-solid": "Material tint over a backdrop.",
	"--ca-glass-tint-thick": "Material tint over a backdrop.",
	"--ca-glass-tint-thin": "Material tint over a backdrop.",
	"--ca-glass-tint-ultra-thin": "Material tint over a backdrop.",
	"--ca-glow-primary": "Brand glow behind a surface.",
	"--ca-glow-primary-strong": "Brand glow behind a surface.",
	"--ca-preset-swatch-amber": "Swatch of the preset picker, labelled by name.",
	"--ca-preset-swatch-crimson": "Swatch of the preset picker, labelled by name.",
	"--ca-preset-swatch-cyan": "Swatch of the preset picker, labelled by name.",
	"--ca-preset-swatch-emerald": "Swatch of the preset picker, labelled by name.",
	"--ca-preset-swatch-ocean": "Swatch of the preset picker, labelled by name.",
	"--ca-preset-swatch-rose": "Swatch of the preset picker, labelled by name.",
	"--ca-preset-swatch-slate": "Swatch of the preset picker, labelled by name.",
	"--ca-preset-swatch-violet": "Swatch of the preset picker, labelled by name.",
	"--ca-scrim-color": "Dims the page behind a modal; it carries no text.",
	"--ca-scrollbar-thumb": "Scrollbar thumb: the platform scrollbar is the operable control.",
	"--ca-scrollbar-thumb-hover": "Scrollbar thumb: the platform scrollbar is the operable control.",
	"--ca-selection-bg": "Text-selection highlight: the browser keeps the selected text readable.",
	"--ca-semantic-secondary": "Neutral fill behind a secondary chip; its text is --ca-text-primary.",
	"--ca-vibrancy-fill": "Fill of a vibrancy material.",
	"--ca-vibrancy-secondary":
		"Second label tier of a see-through window, below 4.5:1 by design: use --ca-text-secondary for information.",
	"--ca-vibrancy-tertiary":
		"Third label tier of a see-through window, below 3:1 by design: decoration only.",
	"--ca-vibrancy-separator": "Hairline of a vibrancy material.",
};
