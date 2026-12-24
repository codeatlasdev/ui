// The page of each docs group (/docs/inputs/) that is only a list of its pages: written from their titles and
// descriptions, in the order of the menu. Run it after adding, renaming or describing a page (#2800):
//   bun site/scripts/docs-groups.ts
import { globSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { buildNav, type DocMeta, docHref } from "../src/lib/nav.ts";

const DOCS = new URL("../src/content/docs/", import.meta.url).pathname;
/** Groups whose page says more than the list; it links their pages as it sees fit. */
const WRITTEN = new Set(["charts", "motion", "map", "concepts"]);

const front = (text: string) => /^---\n([\s\S]*?)\n---\n/.exec(text)?.[1] ?? "";

/** One line of a frontmatter: `key: text`, quoted or not. */
const value = (yaml: string, key: string) => {
	const text = new RegExp(`^${key}: (.*)$`, "m").exec(yaml)?.[1] ?? "";
	if (text.startsWith("'")) return text.slice(1, -1).replaceAll("''", "'");
	return text.startsWith('"') ? (JSON.parse(text) as string) : text;
};

/** Every page of the docs, from its frontmatter. */
const pages = (): DocMeta[] =>
	globSync("**/*.mdx", { cwd: DOCS }).map((file) => {
		const yaml = front(readFileSync(DOCS + file, "utf8"));
		return {
			slug: file
				.replaceAll("\\", "/")
				.replace(/\.mdx$/, "")
				.replace(/\/index$/, ""),
			title: value(yaml, "title"),
			description: value(yaml, "description"),
			group: value(yaml, "group") as DocMeta["group"],
			order: value(yaml, "order") ? Number(value(yaml, "order")) : undefined,
		};
	});

const REDIRECTS = new URL("../public/_redirects", import.meta.url).pathname;
const BEGIN = "# Component addresses, written by site/scripts/docs-groups.ts. Do not edit below.";

/** `/docs/components/<name>` to the page of that name; of two with one name, the first in the menu. */
function componentRedirects(flat: DocMeta[], current: string): string {
	const names = new Map<string, string>();
	for (const { slug } of flat) {
		const [group, name] = slug.split("/");
		if (name && !["getting-started", "concepts"].includes(group ?? "") && !names.has(name))
			names.set(name, docHref(slug));
	}
	const lines = [...names].flatMap(([name, href]) =>
		["", "/"].map((end) => `/docs/components/${name}${end} ${href} 301`)
	);
	const [own = ""] = current.split(BEGIN);
	return `${own}${BEGIN}\n${lines.join("\n")}\n`;
}

/** The files as they should be: path to text. */
export function groupPages(): Map<string, string> {
	const { flat } = buildNav(pages());
	const files = new Map<string, string>();
	for (const dir of readdirSync(DOCS, { withFileTypes: true })) {
		if (!dir.isDirectory() || WRITTEN.has(dir.name)) continue;
		const path = `${DOCS}${dir.name}/index.mdx`;
		const listed = flat.filter((d) => d.slug.startsWith(`${dir.name}/`));
		const groups = [...new Set(listed.map((d) => d.group))];
		const list = groups.map((group) => {
			const lines = listed
				.filter((d) => d.group === group)
				.map((d) => `- [${d.title}](${docHref(d.slug)}): ${d.description}`);
			return [...(groups.length > 1 ? [`## ${group}`, ""] : []), ...lines].join("\n");
		});
		files.set(path, `---\n${front(readFileSync(path, "utf8"))}\n---\n\n${list.join("\n\n")}\n`);
	}
	files.set(REDIRECTS, componentRedirects(flat, readFileSync(REDIRECTS, "utf8")));
	return files;
}

if (import.meta.main) for (const [path, text] of groupPages()) writeFileSync(path, text);
