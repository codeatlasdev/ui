// The glass fills of a preset, tied to the surface style (#2247). A preset and the style sit on the same element, and a
// brand preset is unlayered, so its fills win over the stylesheet's: they have to go opaque on their own in a style that
// does not blur, or the page shows through a bar. `--x-opaque` is set by materials.css (100% there, 0% where blur is on)
// and inherits, while the surface it mixes in is the element's own, so an island of another scheme gets its own colour.
const SURFACE: Record<string, string> = {
	"--ca-glass-tint-ultra-thin": "raised",
	"--ca-glass-tint-thin": "raised",
	"--ca-glass-tint": "raised",
	"--ca-glass-tint-thick": "overlay",
	"--ca-glass-tint-chrome": "overlay",
	"--ca-glass-bg": "overlay",
};

/** Neutral glass edge and shadow: identical in all built-in presets (per scheme), no `SchemeColors` role. */
export const SHARED_NEUTRALS = ["--ca-glass-border", "--ca-glass-shadow"];

/** `vars` with every glass fill mixed to its solid surface by the style's `--x-opaque`. */
export const styledFills = (vars: Record<string, string>): Record<string, string> =>
	Object.fromEntries(
		Object.entries(vars).map(([name, value]) => [
			name,
			SURFACE[name]
				? `color-mix(in oklab, var(--ca-surface-${SURFACE[name]}) var(--x-opaque, 0%), ${value})`
				: value,
		])
	);
