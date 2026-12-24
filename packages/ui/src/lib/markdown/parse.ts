// ─── Markdown → a small tree, never HTML ─────────────────────────────────────────────────────────────
// The renderer draws this tree with Svelte elements and text nodes, so raw HTML in the source is text by
// construction, and a link carries an `href` only when `markdownHref` accepted it. Streaming: `heal` closes
// what an unfinished source leaves open (an unclosed fence, `**abc`, `[text](ur`) so the page shows the
// finished shape from the first chunk on.
//
// People and models write what this reads, often on a server, so no text may cost more than its length: an
// expression here never lets two repeated parts share a character, and nesting stops at `MAX_DEPTH`.
import { parseInline } from "./inline.js";
import { type Align, type Block, MAX_DEPTH } from "./tree.js";

const FENCE = /^( {0,3})(`{3,}(?!`)|~{3,}(?!~))([^`]*)$/;
const HEADING = /^ {0,3}(#{1,6})(?:[ \t](.*))?$/;
const HR = /^ {0,3}([-*_])(?:[ \t]*\1){2,}[ \t]*$/;
const QUOTE = /^ {0,3}>/;
const BULLET = /^( {0,3})([-*+])([ \t]+)(?![ \t])(.*)$/;
const ORDERED = /^( {0,3})(\d{1,9})([.)])([ \t]+)(?![ \t])(.*)$/;
const DELIM_CELL = /^\s*:?-{1,}:?\s*$/;

function fenceOf(line: string): { ch: string; len: number; indent: number; lang: string } | null {
	const m = FENCE.exec(line);
	if (!m) return null;
	const lang = /^[ \t]*(\S*)/.exec(m[3])?.[1] ?? "";
	return { ch: m[2][0], len: m[2].length, indent: m[1].length, lang };
}

/** Where the blanks that end at `end` start. A loop: `/[ \t]+$/` reads every run of blanks in the line again. */
function beforeBlanks(line: string, end: number): number {
	let at = end;
	while (at > 0 && (line[at - 1] === " " || line[at - 1] === "\t")) at--;
	return at;
}

function closesFence(line: string, f: { ch: string; len: number }): boolean {
	let start = 0;
	while (start < 3 && line[start] === " ") start++;
	let end = start;
	while (line[end] === f.ch) end++;
	return end - start >= f.len && beforeBlanks(line, line.length) === end;
}

/** The text of a heading, from what follows its `#`s: without the blanks around it and a closing run of `#`. */
function headingText(rest: string): string {
	const start = rest.search(/[^ \t]/);
	if (start < 0) return "";
	const end = beforeBlanks(rest, rest.length);
	let hashes = end;
	while (rest[hashes - 1] === "#") hashes--;
	const cut = beforeBlanks(rest, hashes);
	return rest.slice(start, hashes < end && hashes > start && cut < hashes ? cut : end);
}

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

function parseList(lines: string[], start: number, heal: boolean, depth: number): [Block, number] {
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
			items: items.map((it, n) => parseBlocks(it.join("\n"), heal && n === last, depth + 1)),
		},
		i,
	];
}

export function parseBlocks(src: string, heal = false, depth = 0): Block[] {
	if (depth > MAX_DEPTH) return src.trim() ? [{ t: "p", c: [{ t: "text", v: src }] }] : [];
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
			const indent = new RegExp(`^ {0,${fence.indent}}`);
			let j = i + 1;
			while (j < lines.length && !closesFence(lines[j], fence)) {
				body.push(lines[j].replace(indent, ""));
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
			const c = parseInline(headingText(heading[2] ?? ""), heal);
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
			blocks.push({ t: "quote", c: parseBlocks(inner.join("\n"), heal, depth + 1) });
			continue;
		}

		if (BULLET.test(line) || ORDERED.test(line)) {
			const [list, next] = parseList(lines, i, heal, depth);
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
			// One for each character of the table: without a limit a few kilobytes draw millions of cells.
			let empty = 0;
			for (let k = i; k < i + rows; k++) empty += lines[k].length;
			const row = (l: string) => {
				const cs = cells(l).slice(0, width);
				while (cs.length < width && empty-- > 0) cs.push("");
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
