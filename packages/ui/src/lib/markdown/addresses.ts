import { isExternalHref, markdownHref } from "./safe.js";

const AUTOLINK = /<((?:https?:\/\/|mailto:)[^\s<>]+)>/iy;
/** An address up to the first character after its host and query: only this part can make it invalid. */
const HEAD = /https?:\/\/[\\/]*[^\s<\\/#]*[\\/#]?/iy;
const REST = /[^\s<]*/y;
const TRAILING = ".,;:!?'\"*_~)]";

/** Trailing punctuation a bare URL does not own; a `)` stays when the URL opened a `(`. */
function trimUrl(url: string): string {
	let unopened = (url.match(/\)/g)?.length ?? 0) - (url.match(/\(/g)?.length ?? 0);
	let end = url.length;
	for (; end > 0 && TRAILING.includes(url[end - 1]); end--)
		if (url[end - 1] === ")" && unopened-- <= 0) break;
	return url.slice(0, end);
}

function bareUrl(src: string, at: number): string {
	HEAD.lastIndex = at;
	const head = HEAD.exec(src)?.[0] ?? "";
	if (!/[\\/#]$/.test(head)) return trimUrl(head);
	// What is trimmed never reaches back past this character, so the head decides before the rest is read.
	if (!markdownHref(head)) return "";
	REST.lastIndex = at + head.length;
	return trimUrl(head + (REST.exec(src)?.[0] ?? ""));
}

/** The address written as it is at `at` (`<mailto:a@b.co>`, `https://a.co`), when a link may use it. */
export function addressAt(src: string, at: number) {
	AUTOLINK.lastIndex = at;
	const [whole, label] = AUTOLINK.exec(src) ?? [];
	const url = label ?? bareUrl(src, at);
	const href = whole || url.length > 8 ? markdownHref(url) : undefined;
	if (!href) return undefined;
	return { href, external: isExternalHref(href), label: url, length: (whole ?? url).length };
}

/** The destination of `(url "title")`: the url, without `<>` and the title. */
export function destination(raw: string): string {
	const s = raw.trim();
	if (s.startsWith("<")) {
		const end = s.indexOf(">");
		if (end > 0) return s.slice(1, end);
	}
	return s.split(/\s+/, 1)[0] ?? "";
}
