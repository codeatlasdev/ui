/**
 * `mid-word-break` (#2241, #2246): one word, or one number, painted on two lines with no hyphen: "Ativ / o" in a
 * status pill, "0,017 / 9" in a KPI. `overflow-wrap: anywhere` in a box sized by its content does it: the browser
 * then counts every letter as a place to break, and gives the column's width away.
 *
 * Only a plain word (letters of an alphabet that writes words apart) or a number counts. An address, a token, a hash
 * or a word past 24 letters has to break somewhere, and so does code (#2608). `hyphens: auto` is skipped: the page cannot read whether the
 * browser painted the hyphen.
 *
 * It runs in the page (`page.evaluate` sends only this function's source), so it uses nothing from outside.
 */
import type { Finding } from "../detectors.js";

export function craftInPage(): Finding[] {
	const w = window as unknown as {
		__caSel: (e: Element) => string;
		__caSeen: (e: Element) => boolean;
	};
	const WORD =
		/^(?:[\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}\p{M}]{2,24}|[+-]?\d[\d.,:]*\d%?)$/u;
	const out: Finding[] = [];
	const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
	const range = document.createRange();
	const lines = () => {
		const tops: number[] = [];
		for (const r of range.getClientRects())
			if (r.width > 0 && !tops.some((t) => Math.abs(t - r.top) < r.height / 2)) tops.push(r.top);
		return tops.length;
	};
	const named = new Set<Element>();
	for (let n = walk.nextNode(); n; n = walk.nextNode()) {
		const el = n.parentElement;
		const text = n.nodeValue ?? "";
		if (
			!el ||
			named.has(el) ||
			!text.trim() ||
			el.closest("script,style,textarea,code,pre,kbd,samp")
		)
			continue;
		range.selectNodeContents(n);
		if (lines() < 2) continue;
		const cs = getComputedStyle(el);
		if (cs.hyphens === "auto" || /^(vertical|sideways)/.test(cs.writingMode) || !w.__caSeen(el))
			continue;
		for (const m of text.matchAll(/\S+:\/\/\S+|[^\s\u200b\u00ad/\-–—]+/g)) {
			const word = m[0].replace(/^[("'“‘¿¡[]+|[)"'”’\].,;:!?…]+$/g, "");
			if (!WORD.test(word)) continue;
			const from = m.index + m[0].indexOf(word);
			range.setStart(n, from);
			range.setEnd(n, from + word.length);
			if (lines() < 2) continue;
			named.add(el);
			const r = el.getBoundingClientRect();
			out.push({
				detector: "mid-word-break",
				severity: "error",
				message: `"${word}" is broken across lines without a hyphen in a ${Math.round(r.width)}px box`,
				rect: { x: r.left + scrollX, y: r.top + scrollY, width: r.width, height: r.height },
				selector: w.__caSel(el),
			});
			break;
		}
	}
	return out;
}
