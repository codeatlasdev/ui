// The code of a template, followed from the files its route imports: what is shown is what runs.
import { TORRA_PICKER, torraScreen } from "../data/template-pages-torra.ts";

export interface SourceFile {
	/** From `site/src`: `templates/auth/tide/SignIn.svelte`. */
	path: string;
	code: string;
}

// Only statements: a sentence the screen shows may say `from "just now"`.
const IMPORT =
	/(?:^\s*(?:import|export)\s[^"';=]*?\bfrom\s*|^\s*import\s+|\bimport\s*\(\s*)["']([^"']+)["']/gm;
const specifiers = (code: string) => [...code.matchAll(IMPORT)].map((m) => m[1]);

/** `~/x` is `x` under `site/src`; a relative path is read from the file that holds it. */
function join(from: string, spec: string): string {
	const out = spec.startsWith("~/") ? [] : from.split("/").slice(0, -1);
	for (const part of spec.replace(/^~\//, "").split("/")) {
		if (part === "..") out.pop();
		else if (part !== ".") out.push(part);
	}
	return out.join("/");
}

/** The files by folder under `templates/`, in the order folders appear; `index` is the place in `files`. */
export function byFolder(files: readonly SourceFile[]) {
	const folders = new Map<string, { name: string; index: number }[]>();
	files.forEach(({ path }, index) => {
		const parts = path.replace(/^templates\//, "").split("/");
		const name = parts.pop() as string;
		const folder = parts.join("/");
		if (!folders.has(folder)) folders.set(folder, []);
		folders.get(folder)!.push({ name, index });
	});
	return [...folders].map(([folder, list]) => ({ folder, files: list }));
}

/** The `.svelte` and `.ts` files of `~/templates/` that the Astro page of a route renders. */
export const routeEntries = (page: string): string[] =>
	specifiers(page)
		.filter((s) => s.startsWith("~/templates/"))
		.map((s) => s.slice(2));

/**
 * Every file the entries need, the entries first. A file in `skip` is neither shown nor followed: it comes back in
 * `skipped`, for the reader to take from the repository.
 */
export function collectSources(
	entries: string[],
	files: Readonly<Record<string, string>>,
	skip: readonly string[] = []
) {
	const out: SourceFile[] = [];
	const skipped: string[] = [];
	const queue = [...entries];
	const seen = new Set<string>();
	const resolve = (path: string) =>
		[path, `${path}.ts`, `${path}/index.ts`].find((p) => p in files);
	for (let i = 0; i < queue.length; i++) {
		const path = resolve(queue[i]);
		if (!path) throw new Error(`No source file for ${queue[i]}`);
		if (seen.has(path)) continue;
		seen.add(path);
		if (skip.includes(path)) {
			skipped.push(path);
			continue;
		}
		const code = files[path];
		out.push({ path, code });
		for (const spec of specifiers(code))
			if (spec.startsWith(".") || spec.startsWith("~/")) queue.push(join(path, spec));
	}
	return { files: out, skipped };
}

/** The files of the template at `route`, from the source of its Astro page. */
export function templateSources(
	route: string,
	page: string,
	files: Readonly<Record<string, string>>
) {
	const screen = torraScreen(route);
	const entries = routeEntries(page);
	if (!screen) return collectSources(entries, files);
	// A back-office route renders a wrapper that imports the picker of all nine screens. A reader takes the screen, the
	// shell around it and the theme; their router does the picking.
	const wrappers = entries.filter((e) => e.endsWith(".svelte"));
	const found = collectSources(
		[
			screen,
			"templates/_shared/TemplateShell.svelte",
			...entries.filter((e) => !wrappers.includes(e)),
			...(route.startsWith("/templates/admin/") ? ["templates/_shared/auth.ts"] : []),
		],
		files
	);
	return { files: found.files, skipped: [...wrappers, TORRA_PICKER] };
}

/** The peers a subpath of the library needs beside it. */
const PEERS: Record<string, string> = { "@codeatlasdev/ui/charts": "echarts" };

/** One command for every package the files import; Svelte is already in the app. */
export function installLine(files: readonly SourceFile[]): string {
	const names = new Set(["@codeatlasdev/ui"]);
	for (const spec of files.flatMap((f) => specifiers(f.code))) {
		if (spec.startsWith(".") || spec.startsWith("~/") || /^svelte(\/|$)/.test(spec)) continue;
		names.add(
			spec
				.split("/")
				.slice(0, spec.startsWith("@") ? 2 : 1)
				.join("/")
		);
		if (PEERS[spec]) names.add(PEERS[spec]);
	}
	return `bun add ${[...names].join(" ")}`;
}

/** What to hand an AI to build this screen in the reader's app. */
export const templatePrompt = (name: string, url: string, install: string) =>
	`Add the "${name}" screen from the @codeatlasdev/ui templates to my SvelteKit app. Read ${url} for the full code, run \`${install}\`, keep the layout, components and theme tokens, and replace the sample text and data with mine.`;
