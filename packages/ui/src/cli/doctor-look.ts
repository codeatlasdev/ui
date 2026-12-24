// `doctor`: a theme that sets no `look` keeps brand colour on position only until the next major (#2828).
import { readFileSync } from "node:fs";
import type { Finding } from "./doctor.ts";
import { lineOf, relPosix } from "./paths.ts";

/** A theme written in this file: the typed object, `defineTheme`, or a plugin given an object or nothing. */
const THEME =
	/:\s*ThemeOptions\s*=|\bsatisfies\s+ThemeOptions\b|\b(?:defineTheme|caThemePlugin|caThemeHandle)\(\s*[){]|\bcaUI\(\s*(?:\)|\{[^)]*?\btheme:\s*\{)/;
const LOOK = /\blook\b\s*[:,}]/;
const COMMENT = /\/\*[\s\S]*?\*\/|(?<=^|\s)\/\/.*$/gm;

export function lookFindings(files: string[], root: string): Finding[] {
	let first: Finding | undefined;
	for (const file of files) {
		if (!/\.(ts|js|mjs|svelte|astro)$/.test(file) || /\.(test|spec)\./.test(file)) continue;
		const src = readFileSync(file, "utf8");
		const code = src.replace(COMMENT, "");
		if (!THEME.test(code)) continue;
		if (LOOK.test(code)) return [];
		first ??= {
			id: "theme-look",
			level: "warn",
			message: "the theme sets no `look`: the next major reads that as `calm`",
			fix: 'add look: "calm" (neutral navigation, tabs, counts) or look: "brand" (keep today\'s brand colour) to the theme',
			file: relPosix(root, file),
			line: lineOf(src, src.search(THEME)),
		};
	}
	return first ? [first] : [];
}
