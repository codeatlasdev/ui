// ─── Painting matches with the CSS Custom Highlight API: ranges only, the DOM is not changed ────────
import { findRanges } from "./find-text.js";

const ALL = "ca-find";
const CURRENT = "ca-find-current";

export interface FindTarget {
	/** The row holding the current match and which of its matches it is. */
	key: string;
	nth: number;
}

/** The ranges of `query` in the text of `scope`, across its text nodes. */
function rangesIn(scope: Element, query: string, skip: Element | null): Range[] {
	const walker = document.createTreeWalker(scope, 4 /* NodeFilter.SHOW_TEXT */);
	const nodes: Text[] = [];
	const starts: number[] = [];
	let text = "";
	for (let node = walker.nextNode(); node; node = walker.nextNode()) {
		if (skip?.contains(node)) continue;
		starts.push(text.length);
		nodes.push(node as Text);
		text += (node as Text).data;
	}
	let n = 0;
	const point = (offset: number, end: boolean) => {
		while (n + 1 < nodes.length && (end ? starts[n + 1] < offset : starts[n + 1] <= offset)) n++;
		return [nodes[n], offset - starts[n]] as const;
	};
	return findRanges(text, query).map(([a, b]) => {
		const range = document.createRange();
		range.setStart(...point(a, false));
		range.setEnd(...point(b, true));
		return range;
	});
}

/**
 * Highlights `query` in `root`, row by row where rows carry `data-ca-find-key`. Returns the range of the
 * current match (when its row is mounted) and `clear`. Highlights of other find bars are kept.
 */
export function paintMatches(
	root: Element,
	query: string,
	current: FindTarget | undefined,
	skip: Element | null
) {
	const rows = [...root.querySelectorAll("[data-ca-find-key]")];
	const all: Range[] = [];
	let now: Range | undefined;
	for (const scope of rows.length ? rows : [root]) {
		const found = rangesIn(scope, query, skip);
		if (current && scope.getAttribute("data-ca-find-key") === current.key) {
			now = found[current.nth];
			if (now) found.splice(current.nth, 1);
		}
		for (const range of found) all.push(range);
	}
	// A browser without the API still counts and jumps; only the paint is missing.
	const registry = typeof Highlight === "undefined" ? undefined : CSS.highlights;
	const added: [Highlight, Range][] = [];
	const add = (name: string, range: Range) => {
		if (!registry) return;
		let highlight = registry.get(name);
		if (!highlight) registry.set(name, (highlight = new Highlight()));
		highlight.add(range);
		added.push([highlight, range]);
	};
	for (const range of all) add(ALL, range);
	if (now) add(CURRENT, now);
	return {
		current: now,
		clear: () => {
			for (const [highlight, range] of added) highlight.delete(range);
		},
	};
}
