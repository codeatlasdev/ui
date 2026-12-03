// ─── Static marketing blocks: HTML strings, zero JavaScript ───────────────────────────────────────────────
//
// Each function returns markup styled by `@codeatlasdev/ui/styles/static.css` (`ca-mk-*` classes, `--ca-*`
// tokens). Nothing here emits a `<script>` or needs hydration: in Astro render it with
// `<Fragment set:html={hero({ … })} />`. Text is escaped; markup passes only through `raw()`.

import { getGroup } from "../i18n/catalog.js";
import { staticSite } from "../i18n/groups/staticSite.js";
import { escapeHtml } from "../utils/html.js";
import {
	anchor,
	attrs,
	el,
	iconHtml,
	img,
	linkInner,
	type Rich,
	rich,
	type StaticImage,
	type StaticLink,
	safeUrl,
} from "./html.js";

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

/** A row of call-to-action links: the first is primary, the others secondary, unless `variant` says. */
export function actions(links: StaticLink[], locale?: string): string {
	if (!links.length) return "";
	const nt = t(locale).newTab;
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
	/** Small label above the title. */
	tag?: string;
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

// ─── Card grid ───────────────────────────────────────────────────────────────────────────────────────────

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
	/** Level of each card's title. Default 3. */
	headingLevel?: number;
}

export function cardGrid(o: CardGridOptions): string {
	const nt = t(o.locale).newTab;
	const lvl = level(o.headingLevel, 3);
	const card = (c: CardItem) => {
		const title = c.href
			? anchor({ label: c.title, href: c.href, external: c.external }, "ca-mk-card__link", nt)
			: escapeHtml(c.title);
		return `<li class="ca-mk-card"${attrs({ "data-linked": !!c.href })}>${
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
		{ "data-cols": o.columns ?? 3 },
		o.items.map(card).join("")
	);
}

// ─── Team ────────────────────────────────────────────────────────────────────────────────────────────────

export interface TeamMember {
	name: string;
	role?: string;
	city?: string;
	photo?: StaticImage;
	/** Socials or a mail address: `{ label: "LinkedIn", href }`. The label is the accessible name. */
	links?: StaticLink[];
	/** More about the person (text or trusted markup): the card opens it in a native popover (Esc closes it, no script). */
	detail?: Rich;
}

export interface TeamGridOptions extends Common {
	members: TeamMember[];
	headingLevel?: number;
	/** Prefix of the popover ids (`<id>-<n>`). Set it when a page has two team grids with details. Default `ca-mk-team`. */
	id?: string;
}

export function teamGrid(o: TeamGridOptions): string {
	const nt = t(o.locale).newTab;
	const lvl = level(o.headingLevel, 3);
	const base = o.id ?? "ca-mk-team";
	const member = (m: TeamMember, n: number) => {
		const pid = escapeHtml(`${base}-${n}`);
		const role = m.role ? `<p class="ca-mk-member__role">${escapeHtml(m.role)}</p>` : "";
		const name = m.detail
			? `<button class="ca-mk-member__more" type="button" popovertarget="${pid}">${escapeHtml(m.name)}</button>`
			: escapeHtml(m.name);
		const pop = m.detail
			? `<div class="ca-mk-pop" id="${pid}" popover role="dialog" aria-labelledby="${pid}-name">${
					m.photo ? img({ ...m.photo, alt: "" }, "ca-mk-pop__photo") : ""
				}<h${lvl} class="ca-mk-pop__name" id="${pid}-name">${escapeHtml(m.name)}</h${lvl}>${role}<div class="ca-mk-pop__detail">${rich(m.detail)}</div></div>`
			: "";
		return `<li class="ca-mk-member">${m.photo ? img({ alt: m.name, ...m.photo }, "ca-mk-member__photo") : ""}${heading(
			lvl,
			"ca-mk-member__name",
			name
		)}${role}${m.city ? `<p class="ca-mk-member__city">${escapeHtml(m.city)}</p>` : ""}${
			m.links?.length
				? `<ul class="ca-mk-member__links">${m.links.map((l) => `<li>${anchor(l, "ca-mk-member__link", nt)}</li>`).join("")}</ul>`
				: ""
		}${pop}</li>`;
	};
	return el("ul", cx("ca-mk-team", o.class), {}, o.members.map(member).join(""));
}

// ─── Logo wall ───────────────────────────────────────────────────────────────────────────────────────────

export interface LogoItem {
	name: string;
	logo: StaticImage;
	href?: string;
	external?: boolean;
	/** A line under the logo. */
	text?: string;
}

export interface LogoGridOptions extends Common {
	items: LogoItem[];
}

export function logoGrid(o: LogoGridOptions): string {
	const nt = t(o.locale).newTab;
	const item = (i: LogoItem) => {
		const logo = img({ alt: i.name, ...i.logo }, "ca-mk-logo__img");
		const body = i.href
			? anchor({ label: i.name, href: i.href, external: i.external }, "ca-mk-logo__link", nt, logo)
			: logo;
		return `<li class="ca-mk-logo">${body}${i.text ? `<p class="ca-mk-logo__text">${escapeHtml(i.text)}</p>` : ""}</li>`;
	};
	return el("ul", cx("ca-mk-logos", o.class), {}, o.items.map(item).join(""));
}

// ─── Gallery ─────────────────────────────────────────────────────────────────────────────────────────────

export interface GalleryOptions extends Common {
	/** `alt` is required: say what the photo shows, or `""` for a decoration. */
	images: (StaticImage & { alt: string; caption?: string })[];
	/** Columns from 900px up (2 below, on phones too). 4 stays 4 and never drops to 3, so 8 photos never end on a short row. Default 3. */
	columns?: 2 | 3 | 4;
}

export function gallery(o: GalleryOptions): string {
	const fig = (i: GalleryOptions["images"][number]) =>
		`<li><figure class="ca-mk-figure">${img(i, "ca-mk-figure__img")}${
			i.caption
				? `<figcaption class="ca-mk-figure__caption">${escapeHtml(i.caption)}</figcaption>`
				: ""
		}</figure></li>`;
	return el(
		"ul",
		cx("ca-mk-gallery", o.class),
		{ "data-cols": o.columns ?? 3 },
		o.images.map(fig).join("")
	);
}

// ─── Contact cards ───────────────────────────────────────────────────────────────────────────────────────

export interface ContactCard {
	title: string;
	/** Address lines, in `<address>`. */
	address?: string[];
	phone?: string;
	email?: string;
	/** A link to the map; labelled by `mapLabel`. */
	mapHref?: string;
	mapLabel?: string;
	/** Opening hours or a note. */
	hours?: string;
	/** On top of the card. */
	image?: StaticImage;
}

export interface ContactCardsOptions extends Common {
	items: ContactCard[];
	headingLevel?: number;
}

export function contactCards(o: ContactCardsOptions): string {
	const card = (c: ContactCard) => {
		const rows = [
			c.address?.length ? `<p>${c.address.map(escapeHtml).join("<br>")}</p>` : "",
			c.phone
				? `<p><a href="tel:${escapeHtml(c.phone.replace(/[^\d+]/g, ""))}">${escapeHtml(c.phone)}</a></p>`
				: "",
			c.email ? `<p><a href="mailto:${escapeHtml(c.email)}">${escapeHtml(c.email)}</a></p>` : "",
			c.mapHref
				? `<p><a href="${escapeHtml(safeUrl(c.mapHref))}">${escapeHtml(c.mapLabel ?? c.mapHref)}</a></p>`
				: "",
			c.hours ? `<p class="ca-mk-contact__hours">${escapeHtml(c.hours)}</p>` : "",
		].join("");
		return `<li class="ca-mk-contact">${c.image ? img(c.image, "ca-mk-contact__img") : ""}${heading(level(o.headingLevel, 3), "ca-mk-contact__title", escapeHtml(c.title))}<address class="ca-mk-contact__body">${rows}</address></li>`;
	};
	return el("ul", cx("ca-mk-contacts", o.class), {}, o.items.map(card).join(""));
}

// ─── FAQ ─────────────────────────────────────────────────────────────────────────────────────────────────

export interface FaqOptions extends Common {
	items: { question: string; answer: Rich; open?: boolean }[];
	/** Same `name` on every item = opening one closes the others (native, no script). Default: independent. */
	exclusive?: string;
}

export function faq(o: FaqOptions): string {
	const item = (i: FaqOptions["items"][number]) =>
		`<details class="ca-mk-faq__item"${attrs({ name: o.exclusive, open: i.open })}><summary class="ca-mk-faq__q">${escapeHtml(i.question)}</summary><div class="ca-mk-faq__a">${rich(i.answer)}</div></details>`;
	return el("div", cx("ca-mk-faq", o.class), {}, o.items.map(item).join(""));
}

// ─── Footer ──────────────────────────────────────────────────────────────────────────────────────────────

export interface FooterOptions extends Common {
	brand?: { name: string; href?: string; text?: string; logo?: StaticImage };
	columns?: { title: string; links: StaticLink[] }[];
	socials?: StaticLink[];
	/** Copyright and legal line. */
	legal?: Rich;
	/** Level of the column titles. Default 2. */
	headingLevel?: number;
}

export function siteFooter(o: FooterOptions): string {
	const m = t(o.locale);
	const brand = o.brand
		? `<div class="ca-mk-footer__brand">${
				o.brand.logo
					? `<a class="ca-mk-footer__logo" href="${escapeHtml(safeUrl(o.brand.href ?? "/"))}">${img({ alt: o.brand.name, ...o.brand.logo }, "ca-mk-footer__logo-img")}</a>`
					: `<a class="ca-mk-footer__name" href="${escapeHtml(safeUrl(o.brand.href ?? "/"))}">${escapeHtml(o.brand.name)}</a>`
			}${o.brand.text ? `<p class="ca-mk-footer__text">${escapeHtml(o.brand.text)}</p>` : ""}</div>`
		: "";
	const cols = (o.columns ?? [])
		.map(
			(c) =>
				`<nav class="ca-mk-footer__col" aria-label="${escapeHtml(c.title)}">${heading(level(o.headingLevel, 2), "ca-mk-footer__title", escapeHtml(c.title))}<ul>${c.links
					.map((l) => `<li>${anchor(l, "ca-mk-footer__link", m.newTab)}</li>`)
					.join("")}</ul></nav>`
		)
		.join("");
	const socials = o.socials?.length
		? `<ul class="ca-mk-footer__socials" aria-label="${escapeHtml(m.social)}">${o.socials
				.map((l) => `<li>${anchor(l, "ca-mk-footer__link", m.newTab, linkInner(l, true))}</li>`)
				.join("")}</ul>`
		: "";
	return el(
		"footer",
		cx("ca-mk-footer", o.class),
		{},
		`<div class="ca-mk-footer__grid">${brand}${cols}</div>${socials}${
			o.legal ? `<p class="ca-mk-footer__legal">${rich(o.legal)}</p>` : ""
		}`
	);
}

// ─── Video facade ────────────────────────────────────────────────────────────────────────────────────────

export interface VideoFacadeOptions extends Common {
	provider: "youtube" | "vimeo";
	/** The video id (`dQw4w9WgXcQ`, `76979871`): letters, digits, `-` and `_`. */
	id: string;
	title: string;
	/** The still. YouTube: defaults to its `hqdefault` frame (a request to youtube's image host); pass your own to stay first-party. Vimeo: required. */
	poster?: StaticImage;
	/** Default `16 / 9`. */
	ratio?: string;
}

const VIDEO = {
	youtube: {
		watch: (id: string) => `https://www.youtube.com/watch?v=${id}`,
		embed: (id: string) => `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`,
		poster: (id: string) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
	},
	vimeo: {
		watch: (id: string) => `https://vimeo.com/${id}`,
		embed: (id: string) => `https://player.vimeo.com/video/${id}?autoplay=1&dnt=1`,
		poster: () => "",
	},
} as const;

/**
 * A poster and a play button that is a plain link to the video: it works with no script. With
 * `enhanceVideoFacades()` (`@codeatlasdev/ui/static`) the click puts the player in its place instead.
 */
export function videoFacade(o: VideoFacadeOptions): string {
	if (!/^[\w-]+$/.test(o.id)) throw new Error(`videoFacade: invalid ${o.provider} id "${o.id}"`);
	const p = VIDEO[o.provider];
	const src = o.poster ?? { src: p.poster(o.id) };
	const label = `${t(o.locale).playVideo}: ${o.title}`;
	const ratio = o.ratio;
	if (ratio !== undefined && !/^\d+(?:\.\d+)?(?: ?\/ ?\d+(?:\.\d+)?)?$/.test(ratio))
		throw new Error(`videoFacade: invalid ratio "${ratio}"`);
	return el(
		"div",
		cx("ca-mk-video", o.class),
		{
			"data-ca-video": "",
			"data-embed": p.embed(o.id),
			"data-title": o.title,
			style: ratio ? `--ca-mk-video-ratio:${ratio}` : undefined,
		},
		`<a class="ca-mk-video__link" href="${escapeHtml(p.watch(o.id))}" rel="noopener">${
			src.src ? img({ alt: "", ...src }, "ca-mk-video__poster") : ""
		}<span class="ca-mk-video__play" aria-hidden="true"></span><span class="ca-sr-only">${escapeHtml(label)}</span></a>`
	);
}
