/**
 * `formatter-locale` (#2278): `formatDate(order.date)` in an app whose language is not English. The plain formatters write
 * English unless they are given a locale, so a Portuguese screen shows "Nov 28, 2026" and nothing says so.
 */
import type { Report } from "./styling.ts";

/** Which argument of each formatter is the locale. */
const LOCALE_AT: Record<string, number> = {
	formatCurrency: 2,
	formatDate: 1,
	formatNumber: 1,
	formatRelativeTime: 1,
};
const IMPORT = /import\s*\{([^}]*)\}\s*from\s*["']@codeatlasdev\/ui(?:\/utils\/format)?["']/g;
const LANGUAGE = /<I18nProvider\b[^>]*?\blocale=(\S+)|\bsetLocale\(\s*([^,)]+)/g;

/** Whether `src` sets the app's language to one that is not English, or to one chosen at run time. */
export const setsLanguage = (src: string): boolean =>
	[...src.matchAll(LANGUAGE)].some((m) => !/^\{?["'`]en\b/.test(m[1] ?? m[2]));

/** How many arguments the call whose parenthesis opens at `open` has. */
function argumentsAt(src: string, open: number): number {
	let depth = 0;
	let commas = 0;
	let text = "";
	for (let i = open; i < src.length; i++) {
		const c = src[i];
		if (/["'`]/.test(c)) {
			for (i++; i < src.length && src[i] !== c; i++) if (src[i] === "\\") i++;
			text = c;
		} else if (/[([{]/.test(c)) depth++;
		else if (/[)\]}]/.test(c) && --depth === 0) break;
		else if (c === "," && depth === 1) {
			commas++;
			text = "";
		} else if (c.trim()) text = c;
	}
	return commas + (text ? 1 : 0);
}

/** Reports every call with no locale; `translated` (the app has another language) is read only when there is one. */
export function checkFormatters(src: string, translated: () => boolean, report: Report): void {
	for (const [, names] of src.matchAll(IMPORT))
		for (const spec of names.split(",")) {
			const [name, local = name] = spec.trim().split(/\s+as\s+/);
			const at = LOCALE_AT[name];
			if (at === undefined) continue;
			for (const call of src.matchAll(new RegExp(`(?<![\\w$.])${local}\\(`, "g"))) {
				if (argumentsAt(src, call.index + call[0].length - 1) > at || !translated()) continue;
				report(
					"formatter-locale",
					call.index,
					`\`${local}()\` with no locale writes English, and the app has another language`,
					`\`const format = useFormat();\` in the \`<script>\`, then \`format.${name.slice(6).toLowerCase().replace("relativetime", "relative")}(…)\`: it follows the app's locale.`
				);
			}
		}
}
