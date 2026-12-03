// ─── @codeatlasdev/ui/static/sections ───────────────────────────────────────────────────────────────────
// More zero-JavaScript blocks for content pages: breadcrumbs, a timeline, a facts band, a section band and a
// floating link. Same contract as `@codeatlasdev/ui/static` (HTML strings styled by `styles/static.css`, text
// escaped, markup only through `raw()`); its own entry so a landing page that needs none of them ships none.

import { getGroup } from "../i18n/catalog.js";
import { staticSite } from "../i18n/groups/staticSite.js";
import { escapeHtml } from "../utils/html.js";
import { el, iconHtml, type Rich, rich, safeUrl, slug } from "./html.js";

interface Common {
	/** Language of the built-in words. Default `en`. */
	locale?: string;
	/** Extra class on the root. */
	class?: string;
}

const t = (locale: string | undefined) => getGroup(staticSite, locale ?? "en");
const cx = (...c: (string | undefined)[]) => c.filter(Boolean).join(" ");
const heading = (level: number, cls: string, inner: string) =>
	`<h${level} class="${cls}">${inner}</h${level}>`;
const level = (n: number | undefined, d: number): number => Math.min(6, Math.max(1, n ?? d));

// ─── Breadcrumbs ─────────────────────────────────────────────────────────────────────────────────────────

export interface BreadcrumbsOptions extends Common {
	/** From the root to the current page. Every item but the last is a link (when it has an `href`). */
	items: { label: Rich; href?: string }[];
	/** Accessible name of the `<nav>`. Default `Breadcrumb` / `Trilha de navegação`. */
	label?: string;
	/** `media`: light text with a shadow, for use over a photo. */
	tone?: "default" | "media";
}

export function breadcrumbs(o: BreadcrumbsOptions): string {
	if (!o.items.length) return "";
	const last = o.items.length - 1;
	const item = (i: BreadcrumbsOptions["items"][number], n: number) =>
		`<li>${
			n === last
				? `<span aria-current="page">${rich(i.label)}</span>`
				: i.href
					? `<a class="ca-mk-crumbs__link" href="${escapeHtml(safeUrl(i.href))}">${rich(i.label)}</a>`
					: `<span>${rich(i.label)}</span>`
		}</li>`;
	return el(
		"nav",
		cx("ca-mk-crumbs", o.class),
		{
			"aria-label": o.label ?? (o.locale === "pt-BR" ? "Trilha de navegação" : "Breadcrumb"),
			"data-tone": o.tone === "media" ? "media" : undefined,
		},
		`<ol>${o.items.map(item).join("")}</ol>`
	);
}

// ─── Timeline, facts, section ────────────────────────────────────────────────────────────────────────────

export interface TimelineOptions extends Common {
	/** In order, oldest first: `label` is the year or date. */
	items: { label: Rich; title: Rich; text?: Rich }[];
	/** Level of each item's title. Default 3. */
	headingLevel?: 2 | 3 | 4;
}

export function timeline(o: TimelineOptions): string {
	const lvl = level(o.headingLevel, 3);
	const item = (i: TimelineOptions["items"][number]) =>
		`<li class="ca-mk-timeline__item"><p class="ca-mk-timeline__label">${rich(i.label)}</p>${heading(lvl, "ca-mk-timeline__title", rich(i.title))}${
			i.text ? `<p class="ca-mk-timeline__text">${rich(i.text)}</p>` : ""
		}</li>`;
	return el("ol", cx("ca-mk-timeline", o.class), {}, o.items.map(item).join(""));
}

export interface FactsOptions extends Common {
	/** `value` is shown first and large; `label` is the term of the description list. */
	items: { value: Rich; label: Rich }[];
}

export function facts(o: FactsOptions): string {
	const item = (i: FactsOptions["items"][number]) =>
		`<div class="ca-mk-facts__item"><dt class="ca-mk-facts__label">${rich(i.label)}</dt><dd class="ca-mk-facts__value">${rich(i.value)}</dd></div>`;
	return el("dl", cx("ca-mk-facts", o.class), {}, o.items.map(item).join(""));
}

export interface SectionOptions extends Common {
	title?: Rich;
	/** Under the title. */
	intro?: Rich;
	/** Under the body: a call to action, a note. */
	outro?: Rich;
	/** The blocks of the band: other blocks' HTML, wrapped in `raw()`, or text. */
	body: Rich;
	/** `inverse` is the dark theme scope: every token inside is the dark set, so contrast comes from the theme. */
	tone?: "default" | "muted" | "inverse";
	/** Level of the title. Default 2. */
	headingLevel?: 2 | 3;
	/** The section's `id`, and the prefix of its title's. Default for the title: from its text. */
	id?: string;
}

export function section(o: SectionOptions): string {
	const tid = o.title === undefined ? undefined : `${o.id ?? `ca-mk-${slug(rich(o.title))}`}-title`;
	const lvl = o.headingLevel === 3 ? 3 : 2;
	const head =
		tid || o.intro
			? `<div class="ca-mk-section__head">${
					tid
						? `<h${lvl} class="ca-mk-section__title" id="${escapeHtml(tid)}">${rich(o.title)}</h${lvl}>`
						: ""
				}${o.intro ? `<div class="ca-mk-section__intro">${rich(o.intro)}</div>` : ""}</div>`
			: "";
	return el(
		"section",
		cx("ca-mk-section", o.class),
		{
			id: o.id,
			"aria-labelledby": tid,
			"data-tone": o.tone && o.tone !== "default" ? o.tone : undefined,
			"data-theme-scope": o.tone === "inverse" ? "dark" : undefined,
		},
		`<div class="ca-mk-section__inner">${head}<div class="ca-mk-section__body">${rich(o.body)}</div>${
			o.outro ? `<div class="ca-mk-section__outro">${rich(o.outro)}</div>` : ""
		}</div>`
	);
}

// ─── Floating link ───────────────────────────────────────────────────────────────────────────────────────

export interface FloatingLinkOptions extends Common {
	href: string;
	/** The accessible name; shown from a wide screen up when there is an `icon`, always without one. */
	label: string;
	icon?: Rich;
	external?: boolean;
}

/** A link fixed at the bottom end of the screen (chat, WhatsApp, a booking). Safe-area aware, a 44px target. */
export function floatingLink(o: FloatingLinkOptions): string {
	return el(
		"a",
		cx("ca-mk-fab", o.class),
		{
			href: safeUrl(o.href),
			"data-icon": !!o.icon,
			target: o.external ? "_blank" : undefined,
			rel: o.external ? "noopener noreferrer" : undefined,
		},
		`${iconHtml(o)}<span class="ca-mk-fab__label">${escapeHtml(o.label)}</span>${
			o.external ? ` <span class="ca-sr-only">${escapeHtml(t(o.locale).newTab)}</span>` : ""
		}`
	);
}
