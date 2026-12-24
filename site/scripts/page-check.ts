// Astro integration: after the static build, reads what a search engine reads of every page and fails the build on a
// title or a description a result would cut, one that is too short to say anything, two pages that share one, and a
// page with no structured data (#2783), and on a link that leads to no page (#2800).
import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { AstroIntegration } from "astro";
import { DEMO_AREAS, leadsNowhere } from "../src/lib/demo-links.ts";
import { TITLE_MAX } from "../src/lib/page-title.ts";
import { isNoindex } from "./sitemap-rules.ts";

export const DESCRIPTION = { min: 50, max: 160 };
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
		const awaited = /<link rel="expect" href="#([^"]+)"/.exec(head)?.[1];
		if (awaited && !html.includes(` id="${awaited}"`))
			out.push(`${path}: nothing has the id "${awaited}" the first paint waits for`);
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

/** Served by `functions/`, so no file of the build answers them. */
const AT_THE_EDGE = new Set(["/changelog.json", "/changelog/feed.xml"]);
const ORIGIN = "https://site.invalid";
const VOID = /^(area|base|br|col|embed|hr|img|input|link|meta|source|track|wbr)$/;
/** A whole tag, a quoted `>` included; `script`, `style` and comments are matched whole so their text is skipped. */
const TAG =
	/<!--[\s\S]*?-->|<(script|style)\b[\s\S]*?<\/\1>|<(\/?)([a-zA-Z][\w-]*)((?:"[^"]*"|'[^']*'|[^'">])*)>/g;

/** Every `href` of an `<a>` of the page, and whether it is inside a live demo. */
function* anchors(html: string): Generator<{ href: string; demo: boolean }> {
	const open: { name: string; demo: boolean }[] = [];
	for (const [, , closing, name, attributes = ""] of html.matchAll(TAG)) {
		if (!name) continue;
		if (closing) {
			const at = open.findLastIndex((e) => e.name === name);
			if (at >= 0) open.length = at;
			continue;
		}
		const classes = /\sclass="([^"]*)"/.exec(attributes)?.[1]?.split(/\s+/) ?? [];
		const demo = open.at(-1)?.demo === true || classes.some((c) => DEMO_AREAS.includes(c));
		const href = name === "a" ? /\shref="([^"]*)"/.exec(attributes)?.[1] : undefined;
		if (href !== undefined) yield { href: text(href), demo };
		if (!VOID.test(name) && !attributes.endsWith("/")) open.push({ name, demo });
	}
}

/**
 * Links of the site that lead to no page. Inside a live demo, an address only the demo knows is held by
 * `demo-links.ts`; one under a section of the site is followed, so it has to exist.
 */
export function deadLinks(
	pages: Iterable<{ path: string; html: string }>,
	exists: (pathname: string) => boolean
): string[] {
	const out = new Set<string>();
	for (const { path, html } of pages) {
		const from = `${ORIGIN}${path}`;
		for (const { href, demo } of anchors(html)) {
			if (
				href.length > 1 &&
				href.startsWith("#") &&
				!demo &&
				!html.includes(` id="${decodeURIComponent(href.slice(1))}"`)
			)
				out.add(`${path}: a link to ${href}, which nothing on the page has as its id`);
			const to = new URL(href, from);
			if (to.origin !== ORIGIN || AT_THE_EDGE.has(to.pathname)) continue;
			if ((demo && leadsNowhere(to.href, from)) || exists(decodeURIComponent(to.pathname)))
				continue;
			out.add(`${path}: a link to ${to.pathname}, which is no page of the site`);
		}
	}
	return [...out];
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
				const exists = (pathname: string) => {
					const file = join(dist, pathname);
					return (
						existsSync(file) &&
						(!statSync(file).isDirectory() || existsSync(join(file, "index.html")))
					);
				};
				const problems = [...pageProblems(read), ...deadLinks(read, exists)];
				if (problems.length)
					throw new Error(
						`${problems.length} problems in the built pages:\n${problems.slice(0, 40).join("\n")}`
					);
				logger.info(`${read.length} pages: titles, descriptions, structured data and links`);
			},
		},
	};
}
