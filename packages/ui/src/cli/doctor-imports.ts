// The `doctor` checks of what the app imports: an optional peer a feature needs, and a style sheet a class needs.
import { readFileSync } from "node:fs";
import { OPTIONAL_PEERS } from "../lib/integrations/optional-peers.ts";
import { optInUses, sheetFix, sheetImports, sheetMissing } from "./check/sheets.ts";
import type { Finding } from "./doctor.ts";
import { peerChecker } from "./optional-peers.ts";
import { lineOf, relPosix } from "./paths.ts";

/** An optional peer the app's own imports need but package.json does not list. */
export function optionalPeerFindings(files: string[], root: string): Finding[] {
	const out: Finding[] = [];
	const has = peerChecker(root);
	const icons = has("@lucide/svelte");
	const shiki = has("shiki");
	for (const file of files.filter((f) => /\.(svelte|ts|js|astro)$/.test(f))) {
		const src = readFileSync(file, "utf8");
		const icon = icons && /from\s+["']@lucide\/svelte[/"']/.exec(src);
		if (icons && icon)
			out.push({
				id: "optional-peer",
				level: "error",
				message: "the app imports @lucide/svelte and it is not installed",
				fix: icons.fix,
				file: relPosix(root, file),
				line: lineOf(src, icon.index),
			});
		const md = shiki && /from\s+["']@codeatlasdev\/ui\/(markdown|chat)["']/.exec(src);
		if (md)
			out.push({
				id: "optional-peer",
				level: "warn",
				message: `/${md[1]} shows code blocks as plain text: highlighting needs shiki`,
				fix: shiki.fix,
				file: relPosix(root, file),
				line: lineOf(src, md.index),
			});
		for (const need of OPTIONAL_PEERS) {
			const lacks = has(need.peer);
			if (!lacks) continue;
			const m = src.match(new RegExp(`from\\s+["']${need.entry}["']`));
			if (m?.index !== undefined)
				out.push({
					id: "optional-peer",
					level: "error",
					message: `${need.feature} needs the optional peer ${need.peer}${lacks.listed ? ", which is listed in package.json but not installed" : ""}`,
					fix: lacks.fix,
					file: relPosix(root, file),
					line: lineOf(src, m.index),
				});
		}
	}
	return out;
}

/** `sheet-import` (#1856): markup using a class of a style sheet no file of the app imports. */
export function sheetFindings(
	files: string[],
	root: string,
	sheetOf: ReadonlyMap<string, string>
): Finding[] {
	if (!sheetOf.size) return [];
	const texts = new Map(files.map((f) => [f, readFileSync(f, "utf8")]));
	const imported = new Set([...texts.values()].flatMap(sheetImports));
	const out: Finding[] = [];
	for (const [file, src] of texts)
		if (/\.(svelte|astro)$/.test(file))
			for (const u of optInUses(src, sheetOf))
				if (!imported.has(u.sheet))
					out.push({
						id: "sheet-import",
						level: "error",
						message: sheetMissing(u),
						fix: sheetFix(u.sheet),
						file: relPosix(root, file),
						line: lineOf(src, u.offset),
					});
	return out;
}
