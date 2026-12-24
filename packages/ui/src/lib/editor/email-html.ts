// ─── The `html` block: untrusted markup rewritten from an allowlist ──────────────────────────────────
// Nothing of the source is copied through: the output is built from the tags, attributes and text the
// scanner recognised, so a `<script>`, an `on…` handler or a `javascript:` address cannot survive.

import { escapeHtml } from "../utils/html.js";
import { href } from "./email-style.js";

const TAGS = new Set(
	"a b blockquote br center code div em font h1 h2 h3 h4 h5 h6 hr i img li ol p pre s small span strong sub sup table tbody td tfoot th thead tr u ul".split(
		" "
	)
);
const VOID = new Set(["br", "hr", "img"]);
/** Their content is code or another document, never text to keep. */
const DROPPED = /^(script|style|iframe|object|svg|math|template|noscript|textarea|title|xmp)$/;
const ATTRS = new Set(
	"align alt bgcolor border cellpadding cellspacing color colspan dir face height href lang role rowspan size src style title valign width".split(
		" "
	)
);
/**
 * A comment, a tag with its attributes, or a run of text (a lone `<` is text). A tag holds no unquoted `<` and its
 * name is read whole, so an unterminated one costs no more than its length.
 */
const TOKEN =
	/<!--[\s\S]*?(?:-->|$)|<(\/?)([a-zA-Z][\w:-]*)(?![\w:-])((?:[^<>"']|"[^"]*"|'[^']*')*)>|[^<]+|</g;
const ATTR = /([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'<>`]+)))?/g;

const NAMED: Record<string, string> = {
	amp: "&",
	lt: "<",
	gt: ">",
	quot: '"',
	apos: "'",
	nbsp: "\u00a0",
};
const decode = (s: string) =>
	s.replace(/&(#x[\da-f]+|#\d+|[a-z]+);?/gi, (m, e: string) => {
		if (e[0] !== "#")
			return Object.hasOwn(NAMED, e.toLowerCase()) ? (NAMED[e.toLowerCase()] as string) : m;
		const code = Number.parseInt(
			e.slice(e[1] === "x" || e[1] === "X" ? 2 : 1),
			/x/i.test(e[1]) ? 16 : 10
		);
		return code <= 0x10ffff ? String.fromCodePoint(code) : "";
	});

/** Declarations that only paint: no `url()`, no escapes, no at-rules, no comments. */
const style = (css: string) =>
	css
		.split(";")
		.map((d) => d.trim())
		.filter(
			(d) =>
				/^[a-z-]+\s*:[^\\@<>{}]*$/i.test(d) &&
				!/url\s*\(|expression|javascript:|\/\*|behavior|-moz-binding/i.test(d)
		)
		.join(";");

function attributes(tag: string, source: string): string {
	let out = "";
	const seen = new Set<string>();
	for (const [, name, a, b, c] of source.matchAll(ATTR)) {
		const key = name.toLowerCase();
		if (!ATTRS.has(key) || seen.has(key)) continue;
		seen.add(key);
		let value: string | undefined = decode(a ?? b ?? c ?? "");
		if (key === "href" || key === "src") {
			value = href(value);
			if (key === "src" && (tag !== "img" || value?.startsWith("mailto:"))) value = undefined;
		} else if (key === "style") value = style(value) || undefined;
		if (value !== undefined) out += ` ${key}="${escapeHtml(value)}"`;
	}
	if (tag === "a") out += ' target="_blank" rel="noopener noreferrer"';
	return out;
}

/** `source` with only the tags and attributes a mail client needs; every open tag is closed. */
export function safeEmailHtml(source: string): string {
	let out = "";
	const open: string[] = [];
	let skip = "";
	for (const [token, slash, name, rest] of source.matchAll(TOKEN)) {
		const tag = name?.toLowerCase();
		if (skip) {
			if (slash && tag === skip) skip = "";
			continue;
		}
		if (!tag) {
			// An entity of the source stays one: as text it can never become markup.
			if (!token.startsWith("<!--"))
				out += escapeHtml(token).replace(/&amp;(#\d+|#x[\da-f]+|[a-z][a-z\d]*);/gi, "&$1;");
		} else if (DROPPED.test(tag)) {
			if (!slash && !rest.endsWith("/")) skip = tag;
		} else if (!TAGS.has(tag)) continue;
		else if (slash) {
			const at = open.lastIndexOf(tag);
			if (at >= 0) for (const t of open.splice(at).reverse()) out += `</${t}>`;
		} else {
			out += `<${tag}${attributes(tag, rest)}>`;
			if (!VOID.has(tag)) open.push(tag);
		}
	}
	for (const t of open.reverse()) out += `</${t}>`;
	return out;
}
