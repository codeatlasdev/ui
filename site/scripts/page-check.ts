// Astro integration: after the static build, reads what a search engine reads of every page and fails the build on a
// title or a description a result would cut, one that is too short to say anything, two pages that share one, and a
// page with no structured data (#2783).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { AstroIntegration } from "astro";
import { TITLE_MAX } from "../src/lib/page-title.ts";
import { isNoindex } from "./sitemap-rules.ts";

const DESCRIPTION = { min: 50, max: 160 };
const text = (html: string) =>
	html
		.replace(/&(?:quot|#34);/g, '"')
		.replace(/&#39;/g, "'")
		.replace(/&lt;/g, "<")
		.replace(/&gt;/g, ">")
		.replace(/&amp;/g, "&");

/** What is wrong with the pages, one line each: `<address>: <problem>`. */
export function pageProblems(pages: Iterable<{ path: string; html: string }>): string[] {
	const out: string[] = [];
	const seen = new Map<string, string>();
	for (const { path, html } of pages) {
		const head = html.slice(0, html.indexOf("</head>"));
		if (isNoindex(head)) continue;
		const title = text(/<title>([^<]*)/.exec(head)?.[1] ?? "");
		const description = text(/<meta name="description" content="([^"]*)"/.exec(head)?.[1] ?? "");
		if (!title || title.length > TITLE_MAX)
			out.push(`${path}: title of ${title.length} characters, 1 to ${TITLE_MAX} fit: "${title}"`);
		if (description.length < DESCRIPTION.min || description.length > DESCRIPTION.max)
			out.push(
				`${path}: description of ${description.length} characters, ${DESCRIPTION.min} to ${DESCRIPTION.max} fit: "${description}"`
			);
		if (!head.includes('type="application/ld+json"')) out.push(`${path}: no structured data`);
		for (const [what, value] of Object.entries({ title, description })) {
			const first = seen.get(`${what} ${value}`);
			if (first) out.push(`${path}: the same ${what} as ${first}: "${value}"`);
			else seen.set(`${what} ${value}`, path);
		}
	}
	return out;
}

export function pageCheck(): AstroIntegration {
	return {
		name: "codeatlas-page-check",
		hooks: {
			"astro:build:done": ({ dir, pages, logger }) => {
				const dist = fileURLToPath(dir);
				const read = pages.flatMap(({ pathname }) => {
					if (pathname === "404/") return [];
					const html = readFileSync(join(dist, pathname, "index.html"), "utf8");
					return [{ path: `/${pathname}`, html }];
				});
				const problems = pageProblems(read);
				if (problems.length)
					throw new Error(
						`${problems.length} problems in what a search result shows:\n${problems.slice(0, 40).join("\n")}`
					);
				logger.info(`${read.length} pages: titles, descriptions and structured data`);
			},
		},
	};
}
