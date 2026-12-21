// ─── Hero and the call-to-action row: zero-JavaScript HTML strings (see `blocks.ts`) ──────────────────────

import { escapeHtml } from "../utils/html.js";
import { type Common, cx, heading, level, words } from "./common.js";
import { anchor, el, img, type Rich, rich, type StaticImage, type StaticLink } from "./html.js";

/** A row of call-to-action links: the first is primary, the others secondary, unless `variant` says. */
export function actions(links: StaticLink[], locale?: string): string {
	if (!links.length) return "";
	const nt = words(locale).newTab;
	return `<div class="ca-mk-actions">${links
		.map((l, i) =>
			anchor(l, `ca-mk-btn ca-mk-btn--${l.variant ?? (i === 0 ? "primary" : "secondary")}`, nt)
		)
		.join("")}</div>`;
}

// ─── Hero ────────────────────────────────────────────────────────────────────────────────────────────────

export interface HeroOptions extends Common {
	/** Text, or `raw("Acme<sup>®</sup>")` for a mark. */
	title: Rich;
	/** Small label above the title, in a brand pill. */
	tag?: string;
	/** A line of plain text right above the title (no pill): "Since 2004", "Porto · Lisbon". */
	kicker?: Rich;
	text?: Rich;
	/** `cover`: the image fills the band behind the text. `split`: a gradient band, the text left and `media` right. */
	variant?: "cover" | "split";
	/** The `cover` image. Loaded eagerly: it is the largest paint. */
	image?: StaticImage;
	/** The `split` aside: a picture, a video facade, a logo. */
	media?: Rich;
	actions?: StaticLink[];
	/** A strip of facts under the band: `{ value: "20 years", label: "on the road" }`. */
	highlights?: { label: string; value?: string }[];
	/**
	 * Breadcrumbs above the title: the markup of `breadcrumbs()` from `@codeatlasdev/ui/static/sections`, wrapped
	 * in `raw()`. Over a `cover` image they read light (the `media` look) unless their `tone` says otherwise.
	 */
	breadcrumbs?: Rich;
	/** Default 1. */
	headingLevel?: number;
}

export function hero(o: HeroOptions): string {
	const variant = o.variant ?? (o.image ? "cover" : "split");
	const copy = [
		rich(o.breadcrumbs),
		o.tag ? `<p class="ca-mk-hero__tag">${escapeHtml(o.tag)}</p>` : "",
		o.kicker ? `<p class="ca-mk-hero__kicker">${rich(o.kicker)}</p>` : "",
		heading(level(o.headingLevel, 1), "ca-mk-hero__title", rich(o.title)),
		o.text ? `<p class="ca-mk-hero__text">${rich(o.text)}</p>` : "",
		actions(o.actions ?? [], o.locale),
	].join("");
	const strip = o.highlights?.length
		? `<ul class="ca-mk-hero__highlights">${o.highlights
				.map(
					(h) =>
						`<li>${h.value ? `<strong class="ca-mk-hero__value">${escapeHtml(h.value)}</strong> ` : ""}${escapeHtml(h.label)}</li>`
				)
				.join("")}</ul>`
		: "";
	return el(
		"section",
		cx("ca-mk-hero", o.class),
		{ "data-variant": variant },
		`${variant === "cover" && o.image ? img(o.image, "ca-mk-hero__img", true) : ""}<div class="ca-mk-hero__inner"><div class="ca-mk-hero__copy">${copy}</div>${
			variant === "split" && o.media ? `<div class="ca-mk-hero__media">${rich(o.media)}</div>` : ""
		}</div>${strip}`
	);
}
