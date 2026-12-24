// The `doctor` check of `registerLocale` against the string catalog.
import { readFileSync } from "node:fs";
import { groups } from "../lib/i18n/all.ts";
import type { Finding } from "./doctor.ts";
import { lineOf, relPosix } from "./paths.ts";

/** The keys of ${group} in English, the shape every other locale is merged over. */
const catalogKeys = (group: string): Set<string> | null =>
	group in groups
		? new Set(Object.keys((groups as Record<string, { en: object }>)[group].en))
		: null;

const REGISTER = /registerLocale\(\s*["\x27`][^"\x27`]+["\x27`]\s*,\s*\{/g;
const GROUP_OPEN = /(^|[\s,{])([A-Za-z_$][\w$]*)\s*:\s*\{/g;
const KEY = /(^|[\s,{])([A-Za-z_$][\w$]*)\s*:/g;

/** Index just past the `}` that closes the `{` at `open`, skipping strings; -1 when unbalanced. */
function closeOf(src: string, open: number): number {
	let depth = 0;
	for (let i = open; i < src.length; i++) {
		const c = src[i];
		if (c === `"` || c === "\x27" || c === "`") {
			for (i++; i < src.length && src[i] !== c; i++) if (src[i] === "\\") i++;
		} else if (c === "{") depth++;
		else if (c === "}" && --depth === 0) return i + 1;
	}
	return -1;
}

/**
 * `registerLocale("es", { group: { key: "..." } })` merges over English, and a key the catalog does not
 * have is kept but never read: the screen stays English with no error. Reports each such group and key.
 */
export function localeFindings(files: string[], root: string): Finding[] {
	const out: Finding[] = [];
	for (const file of files.filter((f) => /\.(ts|js|svelte|astro)$/.test(f))) {
		const src = readFileSync(file, "utf8");
		for (const call of src.matchAll(REGISTER)) {
			const open = (call.index ?? 0) + call[0].length - 1;
			const end = closeOf(src, open);
			if (end < 0) continue;
			const body = src.slice(open + 1, end - 1);
			const base = open + 1;
			const flag = (at: number, name: string) =>
				out.push({
					id: "locale-key",
					level: "warn",
					message: `registerLocale: "${name}" is not in the catalog, so it renders in English`,
					fix: "check the name with get_export / getMessages(\x27en\x27) (MCP) and correct or remove it",
					file: relPosix(root, file),
					line: lineOf(src, at),
				});
			for (const g of body.matchAll(GROUP_OPEN)) {
				const gOpen = base + (g.index ?? 0) + g[0].length - 1;
				const keys = catalogKeys(g[2]);
				if (!keys) {
					flag(gOpen, g[2]);
					continue;
				}
				const gEnd = closeOf(src, gOpen);
				const inner = src.slice(gOpen + 1, gEnd - 1);
				// Top-level keys of the group only: drop nested objects (message functions keep their own braces).
				let flat = "";
				for (let i = 0, depth = 0; i < inner.length; i++) {
					const c = inner[i];
					if (c === "{" || c === "(" || c === "[") depth++;
					else if (c === "}" || c === ")" || c === "]") depth--;
					flat += depth === 0 || c === "\n" ? c : " ";
				}
				for (const k of flat.matchAll(KEY))
					if (!keys.has(k[2])) flag(gOpen + 1 + (k.index ?? 0) + k[1].length, `${g[2]}.${k[2]}`);
			}
		}
	}
	return out;
}
