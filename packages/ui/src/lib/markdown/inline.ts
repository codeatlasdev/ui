import { addressAt, destination } from "./addresses.js";
import {
	bracketPairs,
	type CodeSpans,
	codeSpans,
	emphasisClosers,
	type FindCloser,
} from "./pairs.js";
import { isExternalHref, markdownHref } from "./safe.js";
import { type Inline, MAX_DEPTH } from "./tree.js";

export type { Inline };

const ESCAPABLE = /[\\`*_{}[\]()#+\-.!~|<>]/;
const WS = /\s/;
const ALNUM = /[\p{L}\p{N}]/u;
/** Up to the next character that can start something. */
const PLAIN = /[^\\`*_~[!<hH\n]*/y;

function emphasis(ch: string, len: number, c: Inline[]): Inline {
	if (ch === "~") return { t: "del", c };
	if (len === 3) return { t: "strong", c: [{ t: "em", c }] };
	return { t: len === 2 ? "strong" : "em", c };
}

export function parseInline(src: string, heal = false, depth = 0): Inline[] {
	if (depth > MAX_DEPTH) return src ? [{ t: "text", v: src }] : [];
	const out: Inline[] = [];
	let text = "";
	/** Spaces at the end of `text`: two before a line break draw it. */
	let spaces = 0;
	let runEnd = 0;
	let pairs: Int32Array | undefined;
	let findCloser: FindCloser | undefined;
	let spans: CodeSpans | undefined;
	const codeAt: CodeSpans = (at) => {
		spans ??= codeSpans(src);
		return spans(at);
	};
	let i = 0;

	const say = (v: string) => {
		text += v;
		spaces = 0;
	};
	const push = (nodes: Inline[] = []) => {
		if (text) out.push({ t: "text", v: text });
		text = "";
		spaces = 0;
		for (const node of nodes) out.push(node);
	};

	/** Each reads what starts at `i` and moves past it, or answers false: then the character is text. */
	const code = (): boolean => {
		const { n, end } = codeAt(i);
		if (end > 0 || (heal && i + n < src.length)) {
			let v = src.slice(i + n, end > 0 ? end : src.length).replace(/\n/g, " ");
			if (v.length > 2 && v.startsWith(" ") && v.endsWith(" ")) v = v.slice(1, -1);
			push();
			if (v) out.push({ t: "code", v });
			i = end > 0 ? end + n : src.length;
			return true;
		}
		if (!heal) say("`".repeat(n));
		i += n;
		return true;
	};

	const mark = (ch: string): boolean => {
		if (runEnd <= i) for (runEnd = i + 1; src[runEnd] === ch;) runEnd++;
		const run = runEnd - i;
		const len = ch === "~" ? (run >= 2 ? 2 : 0) : Math.min(run, 3);
		const after = src[i + len];
		const intraword = ch === "_" && i > 0 && ALNUM.test(src[i - 1]);
		if (len && !intraword && !(after !== undefined && WS.test(after))) {
			findCloser ??= emphasisClosers(src, codeAt);
			const end = findCloser(i + len, ch, len);
			if (end > 0 || heal) {
				const inner = src.slice(i + len, end > 0 ? end : src.length);
				if (end > 0 || inner.trim())
					push([emphasis(ch, len, parseInline(inner, heal && end < 0, depth + 1))]);
				i = end > 0 ? end + len : src.length;
				return true;
			}
		}
		say(ch.repeat(run));
		i += run;
		return true;
	};

	const link = (open: number): boolean => {
		pairs ??= bracketPairs(src);
		const close = pairs[open];
		if (!close) {
			if (heal) i = open + 1;
			return heal;
		}
		const isLink = src[close + 1] === "(";
		const end = isLink ? pairs[close + 1] : 0;
		if (end || (heal && isLink)) {
			// An unfinished destination while streaming: show the label, no link yet.
			// An image is not drawn: its alt text stays, as text.
			const href =
				end && open === i ? markdownHref(destination(src.slice(close + 2, end))) : undefined;
			const c = parseInline(src.slice(open + 1, close), false, depth + 1);
			push(href ? [{ t: "link", href, external: isExternalHref(href), c }] : c);
			i = end ? end + 1 : src.length;
			return true;
		}
		say(src.slice(i, open + 1));
		i = open + 1;
		return true;
	};

	const address = (): boolean => {
		const found = addressAt(src, i);
		if (!found) return false;
		const { href, external, label, length } = found;
		push([{ t: "link", href, external, c: [{ t: "text", v: label }] }]);
		i += length;
		return true;
	};

	const starts = (ch: string): boolean => {
		const next = src[i + 1];
		if (ch === "\\" && next !== undefined && (next === "\n" || ESCAPABLE.test(next))) {
			if (next === "\n") push([{ t: "br" }]);
			else say(next);
			i += 2;
			return true;
		}
		if (ch === "`") return code();
		if (ch === "*" || ch === "_" || ch === "~") return mark(ch);
		if (ch === "[") return link(i);
		if (ch === "!" && next === "[") return link(i + 1);
		if (ch === "<") return address();
		if (ch === "h" || ch === "H") return (i === 0 || !ALNUM.test(src[i - 1])) && address();
		if (ch !== "\n") return false;
		if (spaces >= 2) {
			text = text.slice(0, -spaces);
			push([{ t: "br" }]);
		} else say("\n");
		i++;
		return true;
	};

	while (i < src.length) {
		if (starts(src[i])) continue;
		PLAIN.lastIndex = i + 1;
		PLAIN.test(src);
		const end = PLAIN.lastIndex;
		let last = end;
		while (last > i && src[last - 1] === " ") last--;
		text += src.slice(i, end);
		spaces = last > i ? end - last : spaces + end - i;
		i = end;
	}
	push();
	return out;
}
