/**
 * `sheet-import` (#1856): a class of a style sheet `global.css` does not bundle (`.ca-clamp` of `styles/text.css`,
 * `.ca-mark-note` of `styles/marks.css`) used in markup while the app never imports that sheet. The class then does
 * nothing, and nothing says so. Which class comes from which sheet is read from `parts.json`, never listed here.
 */
import type { Report } from "./styling.ts";

/** A style sheet in `parts.json`: `import` is the sheet's own export, or `global.css` when it bundles the sheet. */
export interface Stylesheet {
	name: string;
	import: string;
	parts: { name: string; stable: boolean }[];
}

/** Every stable class of a sheet `global.css` does not bundle, to the import that ships it. */
export function optInSheets(stylesheets: readonly Stylesheet[] = []): Map<string, string> {
	const out = new Map<string, string>();
	for (const s of stylesheets)
		if (s.import !== "@codeatlasdev/ui/styles/global.css")
			for (const p of s.parts) if (p.stable) out.set(p.name, s.import);
	return out;
}

/** The package style sheets an import, a CSS `@import` or a `<link>` names: `@codeatlasdev/ui/styles/text.css`. */
const SHEET = /@codeatlasdev\/ui\/styles\/[\w./-]+?\.css/g;

/** Every package style sheet `src` imports. */
export const sheetImports = (src: string): string[] => src.match(SHEET) ?? [];

const CLASS = /(?<![\w-])ca-[\w-]+/g;
const STYLE = /<style\b[\s\S]*?<\/style>/g;

export interface SheetUse {
	/** The class, `ca-clamp`. */
	name: string;
	/** What the app imports to get it, `@codeatlasdev/ui/styles/text.css`. */
	sheet: string;
	offset: number;
}

/**
 * The first use of a class of each opt-in sheet in the markup or script of `src` (a class string built in script
 * counts; a `<style>` block selects the class, it does not use it). `sheetOf` maps a class to its sheet's import.
 */
export function optInUses(src: string, sheetOf: ReadonlyMap<string, string>): SheetUse[] {
	if (!sheetOf.size) return [];
	const markup = src.replace(STYLE, (m) => " ".repeat(m.length));
	const out: SheetUse[] = [];
	for (const m of markup.matchAll(CLASS)) {
		const sheet = sheetOf.get(m[0]);
		if (sheet && !out.some((u) => u.sheet === sheet))
			out.push({ name: m[0], sheet, offset: m.index });
	}
	return out;
}

export const sheetMissing = (u: SheetUse) =>
	`\`${u.name}\` comes from ${u.sheet}, which no file of the app imports (\`global.css\` does not include it)`;

export const sheetFix = (sheet: string) =>
	`Import it once, next to global.css: \`import "${sheet}";\` in the root layout, or \`@import "${sheet}";\` in the app's CSS.`;

/** Reports `sheet-import` for `src`; `imported` (the sheets the app imports) is read only when a class is used. */
export function checkSheets(
	src: string,
	sheetOf: ReadonlyMap<string, string>,
	imported: () => ReadonlySet<string>,
	report: Report
): void {
	for (const u of optInUses(src, sheetOf))
		if (!imported().has(u.sheet))
			report("sheet-import", u.offset, sheetMissing(u), sheetFix(u.sheet));
}
