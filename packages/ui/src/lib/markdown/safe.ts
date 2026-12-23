import type { Snippet } from "svelte";
import { safeHref } from "../components/Chat/chat.js";

/**
 * `url` when a Markdown link may use it: an http(s) or relative link (the `safeHref` of the Chat family) or a
 * `mailto:`. Anything else (`javascript:`, `data:`, `vbscript:`…) is `undefined`, so no `href` is ever written for it.
 */
export function markdownHref(url: string | null | undefined): string | undefined {
	const s = url?.trim();
	if (!s) return undefined;
	try {
		if (new URL(s, "https://base.invalid").protocol === "mailto:") return s;
	} catch {
		return undefined;
	}
	return safeHref(s);
}

/**
 * An absolute (or protocol-relative) http(s) link: it leaves the app, so it opens in a new tab. With
 * `origin` (`location.origin`), a link to that origin stays in the app; a server render has none.
 */
export function isExternalHref(href: string, origin?: string): boolean {
	if (!/^(https?:)?\/\//i.test(href)) return false;
	if (!origin) return true;
	try {
		return new URL(href, origin).origin !== origin;
	} catch {
		return true;
	}
}

/** What the `link` snippet of `Markdown` receives. */
export interface MarkdownLink {
	/** Already accepted by `markdownHref`: never `javascript:` or `data:`. */
	href: string;
	/** Leaves the app: another origin. */
	external: boolean;
	/** The label. */
	children: Snippet;
}
