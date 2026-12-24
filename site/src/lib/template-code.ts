// Build time only: the sources of every template, read from the files that run.
import { SITE } from "../../../packages/ui/src/cli/agent-guide.ts";
import { ITEMS } from "./gallery-items";
import { installLine, templatePrompt, templateSources } from "./template-source";

const strip = (found: Record<string, string>) =>
	Object.fromEntries(Object.entries(found).map(([k, v]) => [k.replace(/^\/src\//, ""), v]));
const files = strip(
	import.meta.glob<string>(["/src/templates/**/*.{svelte,ts,css}"], {
		query: "?raw",
		import: "default",
		eager: true,
	}) as Record<string, string>
);
const pages = strip(
	import.meta.glob<string>("/src/pages/templates/**/index.astro", {
		query: "?raw",
		import: "default",
		eager: true,
	}) as Record<string, string>
);

/** The landing page, code, install line and AI prompt of the template at `route`; none for another route. */
export function templateCode(route: string) {
	const item = ITEMS.find((i) => i.route === route);
	const page = pages[`pages${route}index.astro`];
	if (!item || !page) return;
	const found = templateSources(route, page, files);
	const landing = `/gallery/${item.id}/`;
	const install = installLine(found.files);
	return {
		item,
		landing,
		install,
		command: `bunx @codeatlasdev/ui template ${item.id.replace(/^page-/, "")} --write`,
		prompt: templatePrompt(item.title, `${SITE}${landing}`, install),
		...found,
	};
}
