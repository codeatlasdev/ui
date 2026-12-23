/** Where the docs show each demo: read from the `<Demo title description><X client:…>` of every MDX page. */
import { existsSync, readFileSync } from "node:fs";
import { relPosix } from "../../src/cli/paths.ts";
import { mdxFiles } from "./guides.ts";
import { DOCS_DIR } from "./paths.ts";

export interface DemoUsage {
	/** Slug of the docs page: `motion/micro-interactions`. */
	doc: string;
	title: string;
	description: string;
	interactive: boolean;
}

/** A demo shown on several pages belongs to the one named after its folder; a page that only borrows it comes last. */
const nearness = (doc: string, folder: string): number => {
	if (doc === folder) return 3;
	if (doc.startsWith(folder) || doc.split("/").pop()?.startsWith(folder.split("/")[1])) return 2;
	return folder.startsWith(`${doc}/`) ? 1 : 0;
};

export function demoUsages(): Map<string, DemoUsage> {
	const out = new Map<string, DemoUsage>();
	if (!existsSync(DOCS_DIR)) return out;
	for (const file of mdxFiles(DOCS_DIR)) {
		const raw = readFileSync(file, "utf8");
		const doc = relPosix(DOCS_DIR, file).replace(/(\/index)?\.mdx$/, "");
		for (const [, name, path] of raw.matchAll(
			/^import (\w+) from "~\/demos\/([^"?]+)\.svelte";$/gm
		)) {
			const tag = raw.match(new RegExp(`<Demo ([^>]*)>\\s*<${name}\\b([^>]*)>`));
			if (!tag) continue;
			const folder = path.split("/").slice(0, 2).join("/");
			const known = out.get(path);
			if (known && nearness(known.doc, folder) >= nearness(doc, folder)) continue;
			const attr = (k: string) => tag[1].match(new RegExp(`${k}="([^"]*)"`))?.[1] ?? "";
			out.set(path, {
				doc,
				title: attr("title"),
				description: attr("description"),
				interactive: tag[2].includes("client:"),
			});
		}
	}
	return out;
}
