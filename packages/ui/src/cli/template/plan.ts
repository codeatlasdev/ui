// What `codeatlas-ui template <name>` would do in an app: every file with what is there now, and what is left to do.
import { existsSync, readFileSync } from "node:fs";
import { join, posix } from "node:path";
import { astroNotes } from "../init-astro.ts";
import { packageStep } from "../init-package.ts";
import { readDeps, VIEWPORT } from "../init-shared.ts";
import { addCommand, installCommand } from "../optional-peers.ts";
import { inside } from "./safe.ts";
import type { Template, TemplateCatalog, TemplateRoute } from "./types.ts";

export type Target = "sveltekit" | "astro";

export interface PlannedFile {
	path: string;
	content: string;
	/** `differs`: the app has its own version, which only --force replaces. `patch`: something is added to it. */
	status: "create" | "same" | "differs" | "patch";
}

const escape = (text: string) => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;");

function kitPage(name: string, route: TemplateRoute) {
	const component = `import Screen from "#lib/templates/${name}/${route.component}";`;
	return route.pathname
		? `<script lang="ts">
	import { page } from "$app/state";
	${component}

	const pathname = $derived(page.url.pathname.replace(/\\/?$/, "/"));
</script>

<Screen {pathname} />
`
		: `<script lang="ts">
	${component}
</script>

<Screen />
`;
}

function astroPage(file: string, name: string, route: TemplateRoute) {
	const from = posix.relative(posix.dirname(file), `src/lib/templates/${name}/${route.component}`);
	const pathname = route.pathname ? ` pathname={Astro.url.pathname.replace(/\\/?$/, "/")}` : "";
	return `---
import Screen from "${from.startsWith(".") ? from : `./${from}`}";
---
<!doctype html>
<html lang="en">
	<head>
		<meta charset="utf-8" />
		<meta name="viewport" content="${VIEWPORT}" />
		<title>${escape(route.title)}</title>
	</head>
	<body>
		<Screen client:load${pathname} />
	</body>
</html>
`;
}

const routeFile = (target: Target, path: string) =>
	target === "sveltekit" ? `src/routes/${path}/+page.svelte` : `src/pages/${path}.astro`;

/** The files of `template` in the app at `root`, in the order they are reported. */
export function planFiles(
	root: string,
	{ sources, templates }: TemplateCatalog,
	template: Template,
	target: Target
): PlannedFile[] {
	const lib = `src/lib/templates/${template.name}`;
	const page = (file: string, name: string, route: TemplateRoute) =>
		target === "sveltekit" ? kitPage(name, route) : astroPage(file, name, route);
	// Screens behind one sign-in share its address: the page another template wrote there shows the same screen.
	const shared: Record<string, string[]> = {};
	const wanted: [string, string][] = [
		...Object.entries(template.files).map(([path, at]): [string, string] => [
			`${lib}/${path}`,
			// The theme's type comes from the entry of the app's own framework.
			target === "sveltekit"
				? sources[at]?.replace('"@codeatlasdev/ui/astro"', '"@codeatlasdev/ui/vite"')
				: sources[at],
		]),
		...template.routes.map((route): [string, string] => {
			const file = routeFile(target, route.path);
			shared[file] = templates.flatMap((other) =>
				other.routes.filter((r) => r.path === route.path).map((r) => page(file, other.name, r))
			);
			return [file, page(file, template.name, route)];
		}),
	];
	const files = wanted.map(([path, content]): PlannedFile => {
		const at = inside(root, path);
		if (typeof content !== "string") throw new Error(`the template list has no text for ${path}`);
		const now = existsSync(at) ? readFileSync(at, "utf8") : undefined;
		if (now === undefined) return { path, content, status: "create" };
		const ours = now === content || shared[path]?.includes(now);
		return { path, content, status: ours ? "same" : "differs" };
	});
	const source = readFileSync(inside(root, "package.json"), "utf8");
	const patched = packageStep(root, target === "sveltekit").patch?.(source) ?? source;
	files.push({
		path: "package.json",
		content: patched,
		status: patched === source ? "same" : "patch",
	});
	return files;
}

/** What the reader does after the files are there. */
export function nextSteps(
	root: string,
	template: Template,
	target: Target,
	files: readonly PlannedFile[],
	all: readonly Template[]
): { packages: string[]; steps: string[] } {
	const have = readDeps(root) ?? {};
	const packages = template.packages.filter((p) => !(p in have));
	// The two packageStep writes into package.json only need an install.
	const listed = ["@codeatlasdev/ui", "@lucide/svelte"];
	const add = packages.filter((p) => !listed.includes(p));
	const steps: string[] = [];
	if (files.some((f) => f.path === "package.json" && f.status === "patch"))
		steps.push(`Install what package.json now lists: ${installCommand(root)}`);
	if (add.length)
		steps.push(`Add the packages the screen imports: ${addCommand(root)} ${add.join(" ")}`);
	if (!["src/lib/theme.ts", "src/theme.ts"].some((f) => existsSync(join(root, f))))
		steps.push("Set the library up in this app: bunx @codeatlasdev/ui init --write");
	if (target === "astro") steps.push(...astroNotes(root));
	steps.push(
		`Start the dev server and open ${template.routes.map((r) => `/${r.path}`).join(" and ")}`
	);
	const missing = template.links.filter((name) => {
		const route = all.find((t) => t.name === name)?.routes[0];
		return route && !existsSync(join(root, routeFile(target, route.path)));
	});
	if (missing.length)
		steps.push(
			`These screens link to others you do not have yet. Bring one with: bunx @codeatlasdev/ui template <name> --write (${missing.join(", ")})`
		);
	steps.push("The text and numbers are sample data: replace them with yours.");
	if ("_shared/auth.ts" in template.files)
		steps.push(
			"The sign-in is a demo kept in the browser. Replace _shared/auth.ts before real use."
		);
	return { packages, steps };
}
