// ─── Static marketing header: a menu that works with JavaScript off ───────────────────────────────────────
//
// One `<details>` wraps the `<nav>`: on a phone it is the menu button (a native toggle, keyboard and touch),
// on a wide screen `static.css` shows the nav whatever the state (`::details-content { display: contents }`).
// A group of links is a nested `<details name>`: a dropdown on desktop, an accordion on a phone, one open at
// a time. `enhanceSiteNav()` (`@codeatlasdev/ui/static`) adds what only script can: Escape and click-outside
// close with focus returned, and the desktop sync for a browser without `::details-content`.

import { escapeHtml } from "../utils/html.js";
import { words } from "./common.js";
import { actions } from "./hero.js";
import {
	anchor,
	attrs,
	iconHtml,
	img,
	type StaticImage,
	type StaticLink,
	safeUrl,
} from "./html.js";

export interface NavLink extends StaticLink {
	/** A line under the label, in a dropdown. */
	description?: string;
}

export interface NavGroup {
	label: string;
	items: NavLink[];
}

/** A link to the same page in another language. */
export interface NavLanguage {
	label: string;
	href: string;
	/** BCP 47 tag of the target page: its `hreflang`, and the `lang` of the label. */
	lang: string;
	/** The language of this page: marked `aria-current`. */
	current?: boolean;
}

export interface SiteHeaderOptions {
	/** `logo`: an image, or an inline SVG through `raw()` (trusted markup) that follows the text colour with `fill="currentColor"`. */
	brand: { name: string; href?: string; logo?: StaticImage | { html: string } };
	nav: (StaticLink | NavGroup)[];
	/** Calls to action at the end of the nav (inside the menu on a phone). */
	actions?: StaticLink[];
	/** The languages of the site, at the end of the nav. */
	languages?: NavLanguage[];
	/** Accessible name of the `<nav>`. Default: `Main` / `Principal`. */
	label?: string;
	/** Language of the built-in words. Default `en`. */
	locale?: string;
	/** Needed once more than one header is on a page (exclusive groups share it). Default `ca-mk-nav`. */
	id?: string;
	/**
	 * Transparent over the hero at the top of the page (put the header just before it), solid once the page
	 * scrolls past 24px. CSS only (a scroll-driven animation): a browser without one keeps the header solid.
	 */
	overlay?: boolean;
	/** The phone menu (below 900px): `panel` (default) under the bar, or `fullscreen`: dark, the whole screen, large rows. */
	menu?: "panel" | "fullscreen";
	class?: string;
}

const isGroup = (e: StaticLink | NavGroup): e is NavGroup => "items" in e;
const LABEL = { en: "Main", "pt-BR": "Principal" } as const;
const LANGS = { en: "Language", "pt-BR": "Idioma" } as const;

export function siteHeader(o: SiteHeaderOptions): string {
	const m = words(o.locale);
	const id = o.id ?? "ca-mk-nav";
	const pt = o.locale === "pt-BR";
	const label = o.label ?? (pt ? LABEL["pt-BR"] : LABEL.en);
	const brandHref = escapeHtml(safeUrl(o.brand.href ?? "/"));
	const logo = o.brand.logo;
	const brand =
		logo && "html" in logo
			? `<a class="ca-mk-nav__brand" href="${brandHref}" aria-label="${escapeHtml(o.brand.name)}"><span class="ca-mk-nav__logo" aria-hidden="true">${logo.html}</span></a>`
			: `<a class="ca-mk-nav__brand" href="${brandHref}">${
					logo
						? img({ alt: o.brand.name, ...logo }, "ca-mk-nav__logo", true)
						: escapeHtml(o.brand.name)
				}</a>`;
	const langs = o.languages?.length
		? `<ul class="ca-mk-nav__langs" aria-label="${pt ? LANGS["pt-BR"] : LANGS.en}">${o.languages
				.map(
					(l) =>
						`<li><a class="ca-mk-nav__link"${attrs({ href: safeUrl(l.href), hreflang: l.lang, lang: l.lang, "aria-current": l.current ? "true" : undefined })}>${escapeHtml(l.label)}</a></li>`
				)
				.join("")}</ul>`
		: "";
	const entry = (e: StaticLink | NavGroup) =>
		isGroup(e)
			? `<li><details class="ca-mk-nav__group"${attrs({ name: id })}><summary class="ca-mk-nav__link ca-mk-nav__trigger">${escapeHtml(e.label)}</summary><ul class="ca-mk-nav__sub">${e.items
					.map(
						(i) =>
							`<li>${anchor(
								i,
								"ca-mk-nav__sublink",
								m.newTab,
								`<span class="ca-mk-nav__sublabel">${iconHtml(i)}${escapeHtml(i.label)}</span>${i.description ? `<span class="ca-mk-nav__desc">${escapeHtml(i.description)}</span>` : ""}`
							)}</li>`
					)
					.join("")}</ul></details></li>`
			: `<li>${anchor(e, "ca-mk-nav__link", m.newTab)}</li>`;
	const cta = actions(o.actions ?? [], o.locale).replace(
		"ca-mk-actions",
		"ca-mk-nav__actions ca-mk-actions"
	);
	return `<header class="ca-mk-nav${o.class ? ` ${escapeHtml(o.class)}` : ""}"${attrs({ "data-overlay": o.overlay, "data-menu": o.menu })}><div class="ca-mk-nav__bar">${brand}<details class="ca-mk-nav__menu" data-ca-nav><summary class="ca-mk-nav__toggle">${escapeHtml(m.menu)}</summary><nav class="ca-mk-nav__panel" aria-label="${escapeHtml(label)}"><ul class="ca-mk-nav__list">${o.nav.map(entry).join("")}</ul>${cta}${langs}</nav></details></div></header>`;
}
