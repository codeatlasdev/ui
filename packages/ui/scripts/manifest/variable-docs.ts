/** What an app needs to restyle a component variable by name: its default and what it changes. */

const squash = (s: string) => s.trim().replace(/\s+/g, " ");

/** The end of the `(` group that is open at `from`. */
function closing(text: string, from: number): number {
	let depth = 0;
	for (let i = from; i < text.length; i++) {
		if (text[i] === "(") depth++;
		else if (text[i] === ")" && depth-- === 0) return i;
	}
	return text.length;
}

/** The first selector of the rule that holds `at`, without Svelte's `:global()`. */
function selectorAt(css: string, at: number): string {
	let depth = 0;
	let open = at;
	for (; open >= 0; open--) {
		if (css[open] === "}") depth++;
		else if (css[open] === "{" && depth-- === 0) break;
	}
	let start = open;
	while (start > 0 && !"{};".includes(css[start - 1] ?? "")) start--;
	const selector = css.slice(start, open).replace(/:global\(((?:[^()]|\([^()]*\))*)\)/g, "$1");
	return squash(selector.split(/,(?![^(]*\))/)[0] ?? "");
}

/**
 * One line per variable of `names`, from the first place that gives it a value: a declaration (`set on .ca-x`) or a
 * `var(--name, fallback)` read (`max-width of .ca-x`). `source` covers values a script or the markup reads. A
 * variable nothing gives a default has no line.
 */
export function describeVariables(
	css: string,
	source: string,
	names: readonly string[]
): Record<string, string> {
	const out: Record<string, string> = {};
	for (const name of names) {
		const given = new RegExp(`var\\(\\s*${name}\\s*,|(?<![\\w-])${name}\\s*:`).exec(css);
		const text = given ? css : source;
		const hit = given ?? new RegExp(`var\\(\\s*${name}\\s*,`).exec(source);
		if (!hit) continue;
		const from = hit.index + hit[0].length;
		if (hit[0].endsWith(":")) {
			const value = text.slice(from).split(/[;}]/)[0] ?? "";
			out[name] = `\`${squash(value)}\`, set on \`${selectorAt(text, hit.index)}\``;
			continue;
		}
		const value = `\`${squash(text.slice(from, closing(text, from)))}\``;
		if (!given) out[name] = `${value}, set from a prop`;
		else {
			const property = /([\w-]+)\s*:[^;{}]*$/.exec(css.slice(0, hit.index))?.[1];
			out[name] = `${value}, ${property} of \`${selectorAt(css, hit.index)}\``;
		}
	}
	return out;
}
