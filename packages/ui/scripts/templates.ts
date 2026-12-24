// The files `codeatlas-ui template` writes, taken from the screens the site runs: what a reader gets is what they saw.
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path/posix";
import { torraScreen } from "../../../site/src/data/template-pages-torra.ts";
import { PAGE_SPECS, type PageSpec } from "../../../site/src/lib/page-specs.ts";
import { installLine, templateSources } from "../../../site/src/lib/template-source.ts";
import { SITE } from "../src/cli/agent-guide.ts";
import type { Template, TemplateCatalog, TemplateRoute } from "../src/cli/template/types.ts";
import { forReader, moveImports, screen } from "./templates-code.ts";

const SIGN_IN = "/templates/admin/sign-in/";
const PICKER_IMPORT = /import BackOffice[^\n]*\n/;

/**
 * A back-office page reaches its screen through the component that picks among all nine. The reader's router does
 * that, so the shell around the screen (`AppDemo`, `AdminApp`) is written again with the one screen in the picker's place.
 */
function frame(shell: string, page: string, target: string, picker: string, app: boolean) {
	const found = picker.match(new RegExp(`page === '${page}'\\}<(\\w+)([^>]*?)\\s*/>`));
	if (!found) throw new Error(`BackOffice.svelte has no screen for "${page}"`);
	const [, name, taken] = found;
	const base = app ? "/templates/app" : "/templates/admin";
	const props = [...taken.matchAll(/\{(\w+)\}/g)].map(([, prop]) =>
		prop === "base" ? `base="${base}"` : prop === "products" ? `products={${app}}` : `{${prop}}`
	);
	return shell
		.replace(PICKER_IMPORT, `import ${name} from './${target}';\n`)
		.replace(/<BackOffice[^>]*\/>/, `<${[name, ...props].join(" ")} />`)
		.replace(/\s*page: Page;/g, "")
		.replace("page, ", "");
}

/** A component with no script is a JavaScript file to TypeScript, and a strict app refuses to import it. */
const typed = (file: string, code: string) =>
	file.endsWith(".svelte") && !code.includes("<script")
		? `<script lang="ts"></script>\n\n${code}`
		: code;

/** Every template, ready to write into an app. */
export function buildTemplates(siteSrc: string): TemplateCatalog {
	const sources = new Map<string, number>();
	const keep = (code: string) => {
		const at = sources.get(code) ?? sources.size;
		sources.set(code, at);
		return at;
	};
	const files: Record<string, string> = {};
	for (const name of readdirSync(join(siteSrc, "templates"), { recursive: true }) as string[]) {
		const path = `templates/${name.replaceAll("\\", "/")}`;
		if (/\.(svelte|ts|css)$/.test(path)) files[path] = readFileSync(join(siteSrc, path), "utf8");
	}
	const astro = (route: string) => readFileSync(join(siteSrc, `pages${route}index.astro`), "utf8");

	const templates = PAGE_SPECS.map((spec): Template => {
		const behindSignIn = spec.auth && spec.route !== SIGN_IN;
		const specs: Pick<PageSpec, "route" | "title">[] = behindSignIn
			? [spec, { route: SIGN_IN, title: "Sign in" }]
			: [spec];
		const found = specs.map(({ route }) => templateSources(route, astro(route), files).files);
		const taken = new Map(found.flat().map((f) => [f.path, f.code]));
		const paths = [...taken.keys()];
		let root = dirname(paths[0]);
		while (!paths.every((p) => p.startsWith(`${root}/`))) root = dirname(root);
		const out = Object.fromEntries(paths.map((p) => [relative(root, p), taken.get(p) as string]));

		const routes = specs.map(({ route, title }, i): TemplateRoute => {
			const page = astro(route);
			const [, component, screenName, path] =
				page.match(/<(\w+) client:load(?: page="([\w-]+)")?( \{pathname\})?\s*\/>/) ?? [];
			const source = page.match(new RegExp(`import ${component} from "~/(.+?)"`))?.[1] as string;
			const theme = page.match(/import \{ theme \} from "~\/(.+?)"/)?.[1];
			const name = i ? "SignInScreen.svelte" : "Screen.svelte";
			let entry = relative(root, source);
			const target = torraScreen(route);
			if (target) {
				entry = "Frame.svelte";
				out[entry] = frame(
					moveImports(files[source], dirname(source), root).replace(
						/import BackOffice[^\n]*from '[^']*'/,
						"import BackOffice from 'picker'"
					),
					screenName,
					relative(root, target),
					files["templates/_shared/BackOffice.svelte"],
					spec.route.startsWith("/templates/app/")
				);
			}
			out[name] = screen(entry, component, theme && `${relative(root, theme)}.ts`, !!path);
			return {
				path: route.slice("/templates/".length, -1),
				component: name,
				pathname: !!path,
				title,
			};
		});

		const code = Object.values(out);
		const app = spec.route.match(/^\/templates\/(app|admin)\/(?!sign-in)/)?.[1];
		const links = PAGE_SPECS.filter(
			(other) =>
				!specs.some((s) => s.route === other.route) &&
				(app
					? other.route.startsWith(`/templates/${app}/`) && other.route !== SIGN_IN
					: code.some((c) => new RegExp(`["'\`]${other.route}["'\`#]`).test(c)))
		).map((other) => other.slug);

		return {
			name: spec.slug,
			title: spec.title,
			about: spec.summary,
			page: `${SITE}/gallery/page-${spec.slug}/`,
			routes,
			files: Object.fromEntries(
				Object.entries(out).map(([k, v]) => [k, keep(forReader(typed(k, v)))])
			),
			packages: installLine(paths.map((path) => ({ path, code: taken.get(path) as string })))
				.split(" ")
				.slice(2),
			links,
		};
	});
	return { sources: [...sources.keys()], templates };
}
