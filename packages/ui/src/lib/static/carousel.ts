// ─── @codeatlasdev/ui/static/carousel ───────────────────────────────────────────────────────────────────
// A carousel of slides: the markup (`carousel()`, zero JavaScript: the first slide shows, the others are
// `hidden`) and the optional script that makes it a WAI-ARIA tabbed carousel (`enhanceCarousel()`). Its own
// entry, so a site without a carousel does not ship the rotation, swipe and tab logic.

import { el, type Rich, rich } from "./html.js";

export { enhanceCarousel } from "./carousel-enhance.js";

export interface CarouselOptions {
	/** Extra class on the root. */
	class?: string;
	/** The slide `id` is the `id` of its element: letters, digits, `-` and `_`. `label` is the name of its tab. */
	slides: { id: string; label: string; body: Rich }[];
	/** Accessible name of the carousel. */
	label: string;
	/**
	 * `hero`: the slides stack in one cell (the carousel keeps the height of the tallest), the shown one fades in
	 * over the last and a `hero()` cover image inside it zooms in slowly; the controls sit over the slide's foot,
	 * and the tabs are dots below 600px. Put a `hero({ variant: "cover" })` in each slide.
	 */
	variant?: "default" | "hero";
	/** Milliseconds between slides. Unset: no automatic rotation. Never rotates under `prefers-reduced-motion`. */
	interval?: number;
	/** Words of the controls `enhanceCarousel()` builds. `slideOf` takes `{n}` and `{total}`. */
	pause?: string;
	play?: string;
	slideOf?: string;
}

/**
 * Without script the first slide is shown and the others are `hidden`. `enhanceCarousel()`
 * makes it a WAI-ARIA carousel with tabs: a Pause/Play button, a tablist, arrow keys and swipe.
 */
export function carousel(o: CarouselOptions): string {
	if (!o.slides.length) return "";
	for (const s of o.slides)
		if (!/^[\w-]+$/.test(s.id)) throw new Error(`carousel: invalid slide id "${s.id}"`);
	const ms = o.interval !== undefined && o.interval > 0 ? Math.round(o.interval) : undefined;
	return el(
		"section",
		o.class ? `ca-mk-carousel ${o.class}` : "ca-mk-carousel",
		{
			"aria-roledescription": "carousel",
			"aria-label": o.label,
			"data-ca-carousel": "",
			"data-variant": o.variant,
			"data-interval": ms,
			"data-pause": o.pause ?? "Pause",
			"data-play": o.play ?? "Play",
			"data-slide-of": o.slideOf ?? "Slide {n} of {total}",
		},
		`<div class="ca-mk-carousel__viewport">${o.slides
			.map((s, n) =>
				el(
					"div",
					"ca-mk-carousel__slide",
					{ id: s.id, "data-label": s.label, hidden: n > 0 },
					rich(s.body)
				)
			)
			.join("")}</div>`
	);
}
