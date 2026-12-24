// `nav-route` (#2599): the app's menu against its `src/routes`. Read from the source: the string `path:` / `href:` of
// every file that declares a menu (`defineNav(`, `NavModule[]`). `nav-ignore` in a comment leaves a page or a line out.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { findingFrom, type Rule } from "../../lib/rules/index.ts";
import { checkNavRoutes } from "../../lib/testing/nav-routes.ts";
import { relPosix } from "../paths.ts";
import type { CheckFinding } from "./types.ts";

const MENU = /\bdefineNav\s*(<[^>]*>)?\(|:\s*NavModule\[\]|:\s*NavTree\b/;
const ENTRY = /\b(?:path|href)\s*:\s*(["'`])(\/(?:(?!\1|\$\{)[^\n])*)\1/g;
/** An entry whose path the source does not spell: a page may well be listed there. */
const COMPUTED = /\bpath\s*:\s*(?!["'`])[A-Za-z_$(]|\bpath\s*:\s*`[^`]*\$\{/;
const PAGE = /^(.*?) has no menu entry: add \{ path: "([^"]*)"/;
const DEAD = /^The menu entry "([^"]*)" has no page/;

/** Not in the public registry: `./rules` has no bytes left for it, and only this check reports it. */
const RULE: Rule = {
	id: "nav-route",
	title: "Every page has a menu entry and every entry has a page",
	check: "In an app with a menu, each page sits under an entry's path and each entry has a page.",
	why: "A page without an entry cannot be reached, and an entry without a page is a dead link.",
	fix: "Add or remove the entry the finding names; a `nav-ignore` comment leaves a page or entry out.",
	strength: "heuristic",
	sources: [],
	severity: "warn",
	checkable: "static",
};

export function navRouteFindings(root: string, files: readonly string[]): CheckFinding[] {
	const routes = join(root, "src", "routes");
	if (!existsSync(routes)) return [];
	const entries: { path: string; file: string; line: number }[] = [];
	let computed = false;
	for (const abs of files) {
		if (!/\.(?:ts|js|svelte)$/.test(abs) || /\.(?:test|spec)\.|\.d\.ts$/.test(abs)) continue;
		const source = readFileSync(abs, "utf8");
		if (!MENU.test(source)) continue;
		computed ||= COMPUTED.test(source);
		source.split("\n").forEach((text, i) => {
			if (text.includes("nav-ignore")) return;
			for (const hit of text.matchAll(ENTRY))
				entries.push({ path: hit[2] as string, file: relPosix(root, abs), line: i + 1 });
		});
	}
	if (!entries.length) return [];
	const at = (message: string, file: string, line: number): CheckFinding => ({
		...findingFrom(RULE, message),
		source: { file, line, column: 1 },
	});
	const out: CheckFinding[] = [];
	// `/offline` is the service worker's answer, never a destination.
	for (const problem of checkNavRoutes(entries, routes, { ignore: ["/offline"] })) {
		const page = PAGE.exec(problem);
		if (page) {
			const [, path, route] = page as unknown as [string, string, string];
			// A record page (`/p/:id`) with no parent entry is reached by a link, not by the menu.
			if (computed || route.includes(":") || readFileSync(path, "utf8").includes("nav-ignore"))
				continue;
			const file = relPosix(root, path);
			out.push(at(`${file} has no menu entry: add { path: "${route}" } to the menu`, file, 1));
			continue;
		}
		const dead = DEAD.exec(problem);
		const entry = entries.find((e) => e.path === dead?.[1]);
		if (entry)
			out.push(
				at(`the menu entry "${entry.path}" has no page under src/routes`, entry.file, entry.line)
			);
	}
	return out;
}
