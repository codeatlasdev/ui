import { type Platform, platform } from "./detect.js";

/**
 * The `intent:` URL that opens `url` in Chrome on Android, from an in-app browser. Host, path, query
 * and the fragment are kept: a route like `/y#/r` arrives at the same screen. Throws on a scheme
 * other than http and https.
 */
export function androidChromeIntent(url: string): string {
	const u = new URL(url);
	if (u.protocol !== "https:" && u.protocol !== "http:")
		throw new TypeError(`[codeatlasdev/ui] androidChromeIntent: only http(s) URLs, got "${url}"`);
	return `intent://${u.host}${u.pathname}${u.search}${u.hash}#Intent;scheme=${u.protocol.slice(0, -1)};package=com.android.chrome;end`;
}

/** Copies `text` to the clipboard; `false` when the browser refuses (some in-app browsers have no Clipboard API, so it falls back to `execCommand`). */
export async function copyLink(text: string): Promise<boolean> {
	try {
		await navigator.clipboard.writeText(text);
		return true;
	} catch {
		const field = document.createElement("textarea");
		field.value = text;
		field.setAttribute("readonly", "");
		field.setAttribute("aria-hidden", "true");
		document.body.append(field);
		field.select();
		try {
			return document.execCommand("copy");
		} catch {
			return false;
		} finally {
			field.remove();
		}
	}
}

export interface OpenInBrowserOptions {
	/** @default this page's platform */
	platform?: Platform;
	/** Leaves the page. @default `location.href = href` */
	navigate?: (href: string) => void;
	/** @default `copyLink` */
	copy?: (text: string) => Promise<boolean>;
}

/** `intent`: handed over to Chrome. `copied`: no way to open it, the link is on the clipboard. `failed`: not even the copy worked. */
export type OpenInBrowserResult = "intent" | "copied" | "failed";

/**
 * Gets `url` (default: this page) out of an in-app browser. On Android it navigates to the Chrome
 * intent; everywhere else, iOS included, there is no way to open the system browser from a page, so it
 * copies the link and the app shows "Link copied, paste it in Safari".
 */
export async function openInBrowser(
	url: string = location.href,
	o: OpenInBrowserOptions = {}
): Promise<OpenInBrowserResult> {
	const href = new URL(url, typeof location === "undefined" ? undefined : location.href).href;
	const plat = o.platform ?? platform();
	if (plat === "android") {
		(o.navigate ?? ((h) => location.assign(h)))(androidChromeIntent(href));
		return "intent";
	}
	return (await (o.copy ?? copyLink)(href)) ? "copied" : "failed";
}
