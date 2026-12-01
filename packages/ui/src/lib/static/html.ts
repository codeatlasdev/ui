// ─── Helpers of the static blocks: escaping, URLs, images, links ──────────────────────────────────────────
// Every block returns an HTML string. Text is escaped; markup is opt-in with `raw()`.

/** Text (escaped) or `{ html }` (trusted markup, written as is). */
export type Rich = string | { html: string };

/** Marks `html` as trusted markup: it is written as is. Never pass user input. */
export const raw = (html: string): { html: string } => ({ html });

export const esc = (s: string): string => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Text or trusted markup, as HTML. */
export const rich = (v: Rich | undefined): string =>
	v === undefined ? "" : typeof v === "string" ? esc(v) : v.html;

/** An `href` or `src`: relative, `#`, `http(s)`, `mailto` and `tel` pass; `javascript:` and the rest become `#`. */
export function safeUrl(url: string): string {
	const u = url.trim();
	return /^(?:[a-z][a-z0-9+.-]*:)/i.test(u) && !/^(?:https?|mailto|tel):/i.test(u) ? "#" : u;
}

type AttrValue = string | number | boolean | undefined;

/** ` name="value"` for each defined entry; `true` writes the bare attribute, `false` and `undefined` nothing. */
export function attrs(o: Record<string, AttrValue>): string {
	let out = "";
	for (const [k, v] of Object.entries(o)) {
		if (v === undefined || v === false) continue;
		out += v === true ? ` ${k}` : ` ${k}="${esc(String(v))}"`;
	}
	return out;
}

/** `<tag class="…" …>inner</tag>`; `inner` is HTML already. */
export const el = (tag: string, cls: string, a: Record<string, AttrValue>, inner = ""): string =>
	`<${tag} class="${cls}"${attrs(a)}>${inner}</${tag}>`;

export interface StaticLink {
	label: string;
	href: string;
	/** Opens in a new tab with `rel="noopener noreferrer"`, and says so to a screen reader. */
	external?: boolean;
	/** The link to the current page: `aria-current="page"`. */
	current?: boolean;
	/** For a call to action: `primary` (default) or `secondary`. */
	variant?: "primary" | "secondary";
}

export interface StaticImage {
	src: string;
	/** Empty (the default) for a decorative image. */
	alt?: string;
	/** Set both: the box is reserved before the image loads. */
	width?: number;
	height?: number;
	srcset?: string;
	sizes?: string;
}

/** `<img>`: lazy by default, `eager` for the one above the fold. */
export function img(i: StaticImage, cls: string, eager = false): string {
	return `<img class="${cls}"${attrs({
		src: safeUrl(i.src),
		alt: i.alt ?? "",
		width: i.width,
		height: i.height,
		srcset: i.srcset,
		sizes: i.sizes,
		loading: eager ? undefined : "lazy",
		decoding: "async",
		fetchpriority: eager ? "high" : undefined,
	})}>`;
}

/** `<a>` of a link; `cls` is its class, `newTab` the words added for an external one. */
export function anchor(l: StaticLink, cls: string, newTab: string, inner?: string): string {
	const text = inner ?? esc(l.label);
	return `<a class="${cls}"${attrs({
		href: safeUrl(l.href),
		"aria-current": l.current ? "page" : undefined,
		target: l.external ? "_blank" : undefined,
		rel: l.external ? "noopener noreferrer" : undefined,
	})}>${text}${l.external ? ` <span class="ca-sr-only">${esc(newTab)}</span>` : ""}</a>`;
}
