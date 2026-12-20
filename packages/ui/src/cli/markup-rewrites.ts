/**
 * `migrate` rewrites done on the markup text, with no TypeScript AST: a class name, an attribute value. Each one
 * is a pure `(path, src) => src` and leaves a file it does not apply to byte-identical.
 */
import MagicString from "magic-string";

/** `class="selectable"`, `class="a selectable b"` and `class:selectable` in markup, `.selectable` in a style block. */
export function renameSelectable(path: string, src: string): string {
	if (!/\.(svelte|astro|mdx|css)$/.test(path) || !/\bselectable\b/.test(src)) return src;
	const out = new MagicString(src);
	for (const m of src.matchAll(/\bclass(=|:)(?:"([^"]*)"|'([^']*)'|selectable\b)/g)) {
		if (m[1] === ":") {
			out.overwrite(m.index, m.index + "class:selectable".length, "class:ca-selectable");
			continue;
		}
		const value = m[2] ?? m[3];
		if (value === undefined || !/(^|\s)selectable(\s|$)/.test(value)) continue;
		const at = m.index + m[0].indexOf(value);
		out.overwrite(
			at,
			at + value.length,
			value.replace(/(^|\s)selectable(?=\s|$)/g, "$1ca-selectable")
		);
	}
	for (const m of src.matchAll(/(^|[\s,>}])\.selectable(?![\w-])/gm))
		out.overwrite(m.index + m[1].length, m.index + m[0].length, ".ca-selectable");
	return out.toString();
}

/** The end of the start tag that opens at `from`: the first `>` outside quotes and `{…}` expressions. */
function tagEnd(src: string, from: number): number {
	let depth = 0;
	let quote = "";
	for (let i = from; i < src.length; i++) {
		const ch = src[i];
		if (quote) {
			if (ch === quote) quote = "";
		} else if (ch === '"' || ch === "'" || ch === "`") quote = ch;
		else if (ch === "{") depth++;
		else if (ch === "}") depth--;
		else if (ch === ">" && depth === 0) return i;
	}
	return src.length;
}

/**
 * `<Button variant="text">` and `<IconButton variant="text">` become `variant="ghost"` (the same look; `text` is
 * deprecated, #1857). Only for the components the file imports from `@codeatlasdev/ui`.
 */
export function buttonTextToGhost(path: string, src: string): string {
	if (!/\.(svelte|astro|mdx)$/.test(path) || !/variant=["']text["']/.test(src)) return src;
	const ours = new Set<string>();
	for (const m of src.matchAll(/import\s*\{([^}]*)\}\s*from\s*["']@codeatlasdev\/ui["']/g))
		for (const name of m[1].split(",")) {
			const [orig, alias] = name.trim().split(/\s+as\s+/);
			if (orig === "Button" || orig === "IconButton") ours.add(alias ?? orig);
		}
	if (!ours.size) return src;
	const out = new MagicString(src);
	for (const m of src.matchAll(/<([A-Z][\w.]*)\b/g)) {
		if (!ours.has(m[1])) continue;
		const end = tagEnd(src, m.index + m[0].length);
		const tag = src.slice(m.index, end);
		const v = tag.match(/\svariant=(["'])text\1/);
		if (v?.index === undefined) continue;
		const at = m.index + v.index + v[0].indexOf("text");
		out.overwrite(at, at + 4, "ghost");
	}
	return out.toString();
}
