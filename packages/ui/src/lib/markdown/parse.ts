// ─── Markdown → a small tree, never HTML ─────────────────────────────────────────────────────────────
// The renderer draws this tree with Svelte elements and text nodes, so raw HTML in the source is text by
// construction, and a link carries an `href` only when `markdownHref` accepted it. Streaming: `heal` closes
// what an unfinished source leaves open (an unclosed fence, `**abc`, `[text](ur`) so the page shows the
// finished shape from the first chunk on.
import { isExternalHref, markdownHref } from "./safe.js";

export type Inline =
	| { t: "text"; v: string }
	| { t: "code"; v: string }
	| { t: "strong" | "em" | "del"; c: Inline[] }
	| { t: "link"; href: string; external: boolean; c: Inline[] }
	| { t: "br" };

export type Align = "left" | "center" | "right" | null;

export type Block =
	| { t: "heading"; depth: 1 | 2 | 3 | 4 | 5 | 6; c: Inline[] }
	| { t: "p"; c: Inline[] }
	| { t: "code"; lang: string; v: string; open: boolean }
	| { t: "quote"; c: Block[] }
	| { t: "list"; ordered: boolean; start: number; items: Block[][] }
	| { t: "table"; align: Align[]; head: Inline[][]; rows: Inline[][][] }
	| { t: "hr" };

const ESCAPABLE = /[\\`*_{}[\]()#+\-.!~|<>]/;
const WS = /\s/;
const ALNUM = /[\p{L}\p{N}]/u;

// ── Inline ─────────────────────────────────────────────────────────────────────────────────────────

/** Index of the `]` that closes the `[` at `open`, or -1. */
function closeBracket(src: string, open: number): number {
	let depth = 0;
	for (let j = open; j < src.length; j++) {
		const c = src[j];
		if (c === "\\") j++;
		else if (c === "[") depth++;
		else if (c === "]" && --depth === 0) return j;
	}
	return -1;
}

/** Index of the `)` that closes the `(` at `open`, or -1. */
function closeParen(src: string, open: number): number {
	let depth = 0;
	for (let j = open; j < src.length; j++) {
		const c = src[j];
		if (c === "\\") j++;
		else if (c === "(") depth++;
		else if (c === ")" && --depth === 0) return j;
		else if (c === "\n") return -1;
	}
	return -1;
}

/** The destination of `(url "title")`: the url, without `<>` and the title. */
function destination(raw: string): string {
	const s = raw.trim();
	if (s.startsWith("<")) {
		const end = s.indexOf(">");
		if (end > 0) return s.slice(1, end);
	}
	return s.split(/\s+/)[0] ?? "";
}

/** Index of the closer of an emphasis run opened at `from - len`, or -1. Skips code spans and escapes. */
function findCloser(src: string, from: number, ch: string, len: number): number {
	const marker = ch.repeat(len);
	for (let j = from; j < src.length; j++) {
		const c = src[j];
		if (c === "\\") {
			j++;
			continue;
		}
		if (c === "`") {
			let n = 1;
			while (src[j + n] === "`") n++;
			const end = src.indexOf("`".repeat(n), j + n);
			if (end > 0) j = end + n - 1;
			else j += n - 1;
			continue;
		}
		if (!src.startsWith(marker, j) || j === from || WS.test(src[j - 1])) continue;
		const next = src[j + len];
		if (len === 1 && (next === ch || src[j - 1] === ch)) continue;
		if (ch === "_" && next !== undefined && ALNUM.test(next)) continue;
		return j;
	}
	return -1;
}

const wrap = (t: "strong" | "em" | "del", c: Inline[]): Inline => ({ t, c });

/** Trailing punctuation a bare URL does not own; a `)` stays when the URL opened a `(`. */
function trimUrl(url: string): string {
	let u = url;
	for (;;) {
		const last = u[u.length - 1];
		if (!last || !/[.,;:!?'"*_~)\]]/.test(last)) return u;
		if (last === ")" && (u.match(/\(/g)?.length ?? 0) >= (u.match(/\)/g)?.length ?? 0)) return u;
		u = u.slice(0, -1);
	}
}

export function parseInline(src: string, heal = false): Inline[] {
	const out: Inline[] = [];
	let text = "";
	const flush = () => {
		if (text) out.push({ t: "text", v: text });
		text = "";
	};
	let i = 0;
	while (i < src.length) {
		const ch = src[i];

		if (ch === "\\" && i + 1 < src.length) {
			const next = src[i + 1];
			if (next === "\n") {
				flush();
				out.push({ t: "br" });
				i += 2;
				continue;
			}
			if (ESCAPABLE.test(next)) {
				text += next;
				i += 2;
				continue;
			}
		}

		if (ch === "`") {
			let n = 1;
			while (src[i + n] === "`") n++;
			const end = src.indexOf("`".repeat(n), i + n);
			if (end > 0 || (heal && i + n < src.length)) {
				const stop = end > 0 ? end : src.length;
				let v = src.slice(i + n, stop).replace(/\n/g, " ");
				if (v.length > 2 && v.startsWith(" ") && v.endsWith(" ")) v = v.slice(1, -1);
				flush();
				if (v) out.push({ t: "code", v });
				i = end > 0 ? end + n : src.length;
				continue;
			}
			if (heal && i + n >= src.length) {
				i += n;
				continue;
			}
			text += "`".repeat(n);
			i += n;
			continue;
		}

		if (ch === "*" || ch === "_" || ch === "~") {
			let run = 1;
			while (src[i + run] === ch) run++;
			const len = ch === "~" ? (run >= 2 ? 2 : 0) : Math.min(run, 3);
			const after = src[i + len];
			const intraword = ch === "_" && i > 0 && ALNUM.test(src[i - 1]);
			if (len && !intraword && !(after !== undefined && WS.test(after))) {
				const end = findCloser(src, i + len, ch, len);
				if (end > 0 || heal) {
					const inner = src.slice(i + len, end > 0 ? end : src.length);
					if (end > 0 || inner.trim()) {
						flush();
						const kids = parseInline(inner, heal && end < 0);
						out.push(
							ch === "~"
								? wrap("del", kids)
								: len === 3
									? wrap("strong", [wrap("em", kids)])
									: wrap(len === 2 ? "strong" : "em", kids)
						);
					}
					i = end > 0 ? end + len : src.length;
					continue;
				}
			}
			text += ch.repeat(run);
			i += run;
			continue;
		}

		if (ch === "[" || (ch === "!" && src[i + 1] === "[")) {
			const image = ch === "!";
			const open = image ? i + 1 : i;
			const close = closeBracket(src, open);
			if (close > 0) {
				if (src[close + 1] === "(") {
					const end = closeParen(src, close + 1);
					if (end > 0 || heal) {
						// An unfinished destination while streaming: show the label, no link yet.
						const inner = src.slice(open + 1, close);
						const href =
							end > 0 && !image ? markdownHref(destination(src.slice(close + 2, end))) : undefined;
						flush();
						// An image is not drawn: its alt text stays, as text.
						const kids = parseInline(inner, false);
						if (href) out.push({ t: "link", href, external: isExternalHref(href), c: kids });
						else out.push(...kids);
						i = end > 0 ? end + 1 : src.length;
						continue;
					}
				}
				text += src.slice(i, open + 1);
				i = open + 1;
				continue;
			}
			if (heal) {
				i = open + 1;
				continue;
			}
		}

		if (ch === "<") {
			const m = /^<((?:https?:\/\/|mailto:)[^\s<>]+)>/i.exec(src.slice(i));
			const href = m && markdownHref(m[1]);
			if (m && href) {
				flush();
				out.push({ t: "link", href, external: isExternalHref(href), c: [{ t: "text", v: m[1] }] });
				i += m[0].length;
				continue;
			}
		}

		if ((ch === "h" || ch === "H") && (i === 0 || !ALNUM.test(src[i - 1]))) {
			const m = /^https?:\/\/[^\s<]+/i.exec(src.slice(i));
			if (m) {
				const url = trimUrl(m[0]);
				const href = markdownHref(url);
				if (href && url.length > 8) {
					flush();
					out.push({ t: "link", href, external: true, c: [{ t: "text", v: url }] });
					i += url.length;
					continue;
				}
			}
		}

		if (ch === "\n") {
			if (/ {2,}$/.test(text)) {
				text = text.replace(/ +$/, "");
				flush();
				out.push({ t: "br" });
			} else text += "\n";
			i++;
			continue;
		}

		text += ch;
		i++;
	}
	flush();
	return out;
}

// ── Blocks ─────────────────────────────────────────────────────────────────────────────────────────

const FENCE = /^( {0,3})(`{3,}|~{3,})[ \t]*([^\s`]*)[^`]*$/;
const HEADING = /^ {0,3}(#{1,6})(?:[ \t]+(.*?))?(?:[ \t]+#+)?[ \t]*$/;
const HR = /^ {0,3}([-*_])(?:[ \t]*\1){2,}[ \t]*$/;
const QUOTE = /^ {0,3}>/;
const BULLET = /^( {0,3})([-*+])([ \t]+)(.*)$/;
const ORDERED = /^( {0,3})(\d{1,9})([.)])([ \t]+)(.*)$/;
const DELIM_CELL = /^\s*:?-{1,}:?\s*$/;

function fenceOf(line: string): { ch: string; len: number; indent: number; lang: string } | null {
	const m = FENCE.exec(line);
	return m ? { ch: m[2][0], len: m[2].length, indent: m[1].length, lang: m[3] } : null;
}
const closesFence = (line: string, f: { ch: string; len: number }) =>
	new RegExp(`^ {0,3}\\${f.ch}{${f.len},}[ \\t]*$`).test(line);

const startsBlock = (line: string) =>
	!!fenceOf(line) ||
	HEADING.test(line) ||
	HR.test(line) ||
	QUOTE.test(line) ||
	BULLET.test(line) ||
	ORDERED.test(line);

function cells(line: string): string[] {
	let s = line.trim();
	if (s.startsWith("|")) s = s.slice(1);
	if (s.endsWith("|") && !s.endsWith("\\|")) s = s.slice(0, -1);
	const out: string[] = [];
	let cur = "";
	for (let i = 0; i < s.length; i++) {
		if (s[i] === "\\" && s[i + 1] === "|") {
			cur += "|";
			i++;
		} else if (s[i] === "|") {
			out.push(cur.trim());
			cur = "";
		} else cur += s[i];
	}
	out.push(cur.trim());
	return out;
}

function tableAt(lines: string[], i: number): number {
	const head = lines[i];
	const delim = lines[i + 1];
	if (head === undefined || delim === undefined || !head.includes("|") || !delim.includes("-"))
		return 0;
	const d = cells(delim);
	if (!d.every((c) => DELIM_CELL.test(c)) || cells(head).length !== d.length) return 0;
	let end = i + 2;
	while (
		end < lines.length &&
		lines[end].trim() &&
		lines[end].includes("|") &&
		!startsBlock(lines[end])
	)
		end++;
	return end - i;
}

function parseList(lines: string[], start: number, heal: boolean): [Block, number] {
	const numbered = ORDERED.exec(lines[start]);
	const ordered = !!numbered;
	const begin = numbered ? Number(numbered[2]) : 1;
	const marker = ordered ? ORDERED : BULLET;
	const items: string[][] = [];
	let i = start;
	let item: string[] | null = null;
	let contentIndent = 0;
	for (; i < lines.length; i++) {
		const line = lines[i];
		const bullet = marker.exec(line);
		if (bullet && (!item || line.search(/\S/) < contentIndent)) {
			const gap = (ordered ? bullet[4] : bullet[3]).length;
			const markerWidth = (ordered ? bullet[2].length + 1 : 1) + bullet[1].length;
			contentIndent = markerWidth + (gap > 4 ? 1 : gap);
			item = [ordered ? bullet[5] : bullet[4]];
			items.push(item);
			continue;
		}
		if (!item) break;
		if (!line.trim()) {
			// A blank line stays in the item only when the next line is still indented under it.
			const next = lines[i + 1];
			if (next !== undefined && next.trim() && next.search(/\S/) >= contentIndent) {
				item.push("");
				continue;
			}
			break;
		}
		if (line.search(/\S/) >= contentIndent) item.push(line.slice(contentIndent));
		else if (startsBlock(line)) break;
		else item.push(line.trim());
	}
	const last = items.length - 1;
	return [
		{
			t: "list",
			ordered,
			start: begin,
			items: items.map((it, n) => parseBlocks(it.join("\n"), heal && n === last)),
		},
		i,
	];
}

export function parseBlocks(src: string, heal = false): Block[] {
	const lines = src.replace(/\r\n?/g, "\n").split("\n");
	const blocks: Block[] = [];
	let i = 0;
	while (i < lines.length) {
		const line = lines[i];
		if (!line.trim()) {
			i++;
			continue;
		}

		const fence = fenceOf(line);
		if (fence) {
			const body: string[] = [];
			let j = i + 1;
			while (j < lines.length && !closesFence(lines[j], fence)) {
				body.push(lines[j].replace(new RegExp(`^ {0,${fence.indent}}`), ""));
				j++;
			}
			const open = j >= lines.length;
			// The closing fence arriving one backtick at a time is not code.
			if (open && heal && /^ {0,3}(`{1,2}|~{1,2})$/.test(body[body.length - 1] ?? "")) body.pop();
			blocks.push({ t: "code", lang: fence.lang, v: body.join("\n"), open });
			i = j + 1;
			continue;
		}

		const heading = HEADING.exec(line);
		if (heading) {
			const c = parseInline(heading[2] ?? "", heal);
			if (c.length) blocks.push({ t: "heading", depth: heading[1].length as 1, c });
			i++;
			continue;
		}

		if (HR.test(line)) {
			blocks.push({ t: "hr" });
			i++;
			continue;
		}

		if (QUOTE.test(line)) {
			const inner: string[] = [];
			while (i < lines.length && QUOTE.test(lines[i]))
				inner.push(lines[i++].replace(/^ {0,3}> ?/, ""));
			blocks.push({ t: "quote", c: parseBlocks(inner.join("\n"), heal) });
			continue;
		}

		if (BULLET.test(line) || ORDERED.test(line)) {
			const [list, next] = parseList(lines, i, heal);
			blocks.push(list);
			i = next;
			continue;
		}

		const rows = tableAt(lines, i);
		if (rows) {
			const align = cells(lines[i + 1]).map((c): Align => {
				const l = c.startsWith(":");
				const r = c.endsWith(":");
				return l && r ? "center" : r ? "right" : l ? "left" : null;
			});
			const width = align.length;
			const row = (l: string) => {
				const cs = cells(l).slice(0, width);
				while (cs.length < width) cs.push("");
				return cs.map((c) => parseInline(c, false));
			};
			blocks.push({
				t: "table",
				align,
				head: row(lines[i]),
				rows: lines.slice(i + 2, i + rows).map(row),
			});
			i += rows;
			continue;
		}

		const para = [line.trim()];
		i++;
		while (i < lines.length && lines[i].trim() && !startsBlock(lines[i]) && !tableAt(lines, i))
			para.push(lines[i++].trim());
		let text = para.join("\n");
		if (heal) text = text.replace(/(^|\n)(`{1,2}|~{1,2})$/, "$1");
		const c = parseInline(text, heal);
		if (c.length) blocks.push({ t: "p", c });
	}
	return blocks;
}

/**
 * The top-level pieces of `src`, split at blank lines outside a code fence. A piece never changes once the
 * next one starts, so a renderer keyed by position redraws only the last piece while a source grows.
 */
export function splitBlocks(src: string): string[] {
	const chunks: string[] = [];
	let cur: string[] = [];
	let fence: { ch: string; len: number } | null = null;
	for (const line of src.replace(/\r\n?/g, "\n").split("\n")) {
		if (fence) {
			if (closesFence(line, fence)) fence = null;
		} else {
			const f = fenceOf(line);
			if (f) fence = f;
			else if (!line.trim()) {
				if (cur.length) chunks.push(cur.join("\n"));
				cur = [];
				continue;
			}
		}
		cur.push(line);
	}
	if (cur.length) chunks.push(cur.join("\n"));
	return chunks;
}
