// ─── Card grid: zero-JavaScript HTML strings (see `blocks.ts`) ──────────────────────────────────────────

import { escapeHtml } from "../utils/html.js";
import { type Common, cx, heading, level, words } from "./common.js";
import { anchor, attrs, el, img, type Rich, rich, type StaticImage } from "./html.js";

export interface CardItem {
	title: string;
	text?: Rich;
	/** Makes the whole card the link, from the title. */
	href?: string;
	external?: boolean;
	image?: StaticImage;
	/** An icon (inline SVG or an emoji), as trusted markup: `raw("<svg …>")`. */
	icon?: Rich;
	/** A line under the text: a price, a date, a place. */
	meta?: string;
	/** A small label over the image corner (the card corner without an image): "New", "-20%". */
	badge?: Rich;
	/** A line at the foot of the card: a price, a date. */
	footer?: Rich;
}

export interface CardGridOptions extends Common {
	items: CardItem[];
	/** Columns from the `md` breakpoint up. Default 3; it is 2 from `sm` and 1 below. */
	columns?: 2 | 3 | 4;
	/**
	 * `overlay`: a card with an `image` puts its text over a tall photo (`--ca-mk-card-ratio`, 3 / 4), on a veil
	 * that darkens its foot (`--ca-mk-card-veil`). A card without one keeps the default look.
	 */
	variant?: "default" | "overlay";
	/** Level of each card's title. Default 3. */
	headingLevel?: number;
}

export function cardGrid(o: CardGridOptions): string {
	const nt = words(o.locale).newTab;
	const lvl = level(o.headingLevel, 3);
	const overlay = o.variant === "overlay";
	const card = (c: CardItem) => {
		const title = c.href
			? anchor({ label: c.title, href: c.href, external: c.external }, "ca-mk-card__link", nt)
			: escapeHtml(c.title);
		const media = overlay && !!c.image;
		return `<li class="ca-mk-card"${attrs({ "data-linked": !!c.href, "data-media": media })}>${
			c.image ? img(c.image, "ca-mk-card__img") : ""
		}${c.badge ? `<span class="ca-mk-card__badge">${rich(c.badge)}</span>` : ""}<div class="ca-mk-card__body">${c.icon ? `<span class="ca-mk-card__icon" aria-hidden="true">${rich(c.icon)}</span>` : ""}${heading(lvl, "ca-mk-card__title", title)}${
			c.text ? `<p class="ca-mk-card__text">${rich(c.text)}</p>` : ""
		}${c.meta ? `<p class="ca-mk-card__meta">${escapeHtml(c.meta)}</p>` : ""}</div>${
			c.footer ? `<div class="ca-mk-card__footer">${rich(c.footer)}</div>` : ""
		}</li>`;
	};
	return el(
		"ul",
		cx("ca-mk-cards", o.class),
		{ "data-cols": o.columns ?? 3, "data-variant": overlay ? "overlay" : undefined },
		o.items.map(card).join("")
	);
}
