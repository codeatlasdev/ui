import { type Entry, subpath } from "./size-lib.js";

/**
 * The zero-JS marketing blocks and their optional DOM helpers: plain TypeScript, no Svelte, an Astro page imports
 * each alone. A block's script or markup that most pages skip gets an entry of its own here (#2081), so it never
 * grows `./static` or `./static/carousel`.
 */
export const STATIC_ENTRIES: Entry[] = [
	subpath("./static", "static/index.js"),
	subpath("./static/sections", "static/sections.js"),
	subpath("./static/carousel", "static/carousel.js"),
	subpath("./static/carousel-controls", "static/carousel-controls.js"),
	subpath("./static/form-honeypot", "static/form-honeypot.js"),
];
