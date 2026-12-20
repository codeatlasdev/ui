/** The `ca-*` classes a piece of CSS defines: the parts of a component or of a shipped style sheet. */

/** A private class: `ca-x-` prefix, so a reader sees it is not a hook (naming rule, #381). */
export const INTERNAL_CLASS = /^ca-x-/;

/** The selectors of a selector list: commas inside `:where(…)`, `:is(…)` or `:global(…)` do not split it. */
function selectorList(list: string): string[] {
	const out = [""];
	let depth = 0;
	for (const ch of list) {
		depth += ch === "(" ? 1 : ch === ")" ? -1 : 0;
		if (ch === "," && depth === 0) out.push("");
		else out[out.length - 1] += ch;
	}
	return out;
}

/** Public `ca-*` class names a component's own CSS defines (descendant `:global()` targets owned elsewhere are skipped). */
export function extractClasses(css: string): string[] {
	const classes = new Set<string>();
	for (const rule of css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{/g))
		for (const part of selectorList(rule[1])) {
			// A selector that starts with `:global(` (or `:global .x`) is the component's own global class.
			const sel = part.trim();
			const owned = sel.startsWith(":global") ? sel : sel.replace(/:global\([^)]*\)/g, "");
			for (const c of owned.matchAll(/\.(ca-[A-Za-z0-9_-]+)/g)) classes.add(c[1]);
		}
	return [...classes].sort();
}
