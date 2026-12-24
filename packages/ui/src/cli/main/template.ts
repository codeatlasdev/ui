// `codeatlas-ui template [name]`: list the whole screens of the library, or write one into the app. Like `init`, it
// writes nothing without --write.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { nearest } from "../check/nearest.ts";
import { noProjectMessage } from "../init-workspace.ts";
import { detectFramework } from "../init.ts";
import { nextSteps, type PlannedFile, planFiles } from "../template/plan.ts";
import type { TemplateCatalog } from "../template/types.ts";
import type { Command } from "./argv.ts";

const LIST = "bunx @codeatlasdev/ui template";

const printJson = (value: unknown) => process.stdout.write(`${JSON.stringify(value, null, 2)}\n`);
const fail = (text: string) => {
	process.stderr.write(`template: ${text}\n`);
	return 1;
};

function unknown(name: string, names: string[]): string {
	const [close = names.find((n) => n.includes(name))] = nearest(name, names, 1);
	return `no template "${name}".${close ? ` Did you mean ${close}?` : ""} See the names: ${LIST}
The templates come with the installed package. For a newer one on the site, run: bun add @codeatlasdev/ui@latest`;
}

/** The list shipped in the package; an unreadable or unexpected one is an error, never a file. */
function readCatalog(dist: string): TemplateCatalog {
	const path = join(dist, "templates.json");
	try {
		const data: TemplateCatalog = JSON.parse(readFileSync(path, "utf8"));
		if (Array.isArray(data?.sources) && Array.isArray(data.templates)) return data;
	} catch {}
	throw new Error(`cannot read ${path}. Reinstall the package: bun add @codeatlasdev/ui`);
}

const WORDS = { create: "create", same: "same", differs: "skipped", patch: "patch" } as const;

function line(f: PlannedFile, write: boolean, force: boolean): string {
	const word = f.status === "differs" && force ? "overwrite" : WORDS[f.status];
	const would = !write && !["same", "skipped"].includes(word) ? "would " : "";
	const why = word === "skipped" ? " (yours differs; --force replaces it)" : "";
	return `${(would + word).padEnd(17)}${f.path}${why}`;
}

function templates(a: Parameters<Command>[0], dist: string): number {
	const [name, ...rest] = a.args;
	if (rest.length) return fail(`one template at a time, got "${a.args.join(" ")}"`);
	const data = readCatalog(dist);
	const all = data.templates;
	const json = a.has("json");
	if (name === undefined) {
		if (json)
			printJson({
				templates: all.map((t) => ({ name: t.name, title: t.title, about: t.about, page: t.page })),
			});
		else
			console.log(
				`${all.map((t) => `${t.name}\n  ${t.title}. ${t.about}\n  ${t.page}`).join("\n")}\n\n${LIST} <name> shows what it would write; --write writes it.`
			);
		return 0;
	}
	const found = all.find((t) => t.name === name);
	if (!found)
		return fail(
			unknown(
				name,
				all.map((t) => t.name)
			)
		);
	const root = resolve(a.flag("dir") ?? process.cwd());
	if (!existsSync(join(root, "package.json"))) return fail(noProjectMessage(root));
	const target = detectFramework(root);
	if (target !== "sveltekit" && target !== "astro")
		return fail(
			`templates need a SvelteKit or an Astro app, and ${root} is neither. Run it in the app's folder or add --dir <path>`
		);
	const write = a.has("write");
	const force = a.has("force");
	const files = planFiles(root, data, found, target);
	// Read before writing: the steps tell what changes, and package.json is one of the changes.
	const { packages, steps } = nextSteps(root, found, target, files, all);
	const skipped = force ? [] : files.filter((f) => f.status === "differs").map((f) => f.path);
	if (write)
		for (const f of files) {
			if (f.status === "same" || skipped.includes(f.path)) continue;
			mkdirSync(dirname(join(root, f.path)), { recursive: true });
			writeFileSync(join(root, f.path), f.content);
		}
	if (json)
		printJson({
			template: found.name,
			framework: target,
			written: write,
			files: files.map(({ path, status }) => ({ path, status })),
			skipped,
			packages,
			next: steps,
		});
	else
		console.log(
			[
				`${found.name}: ${found.title}`,
				"",
				...files.map((f) => line(f, write, force)),
				"",
				...(write ? [] : ["Nothing was written. Run again with --write.", ""]),
				"Next:",
				...steps.map((s, i) => `  ${i + 1}. ${s}`),
			].join("\n")
		);
	// A file left as the app has it means the screen may not be the one shown.
	return write && skipped.length ? 1 : 0;
}

const template: Command = (a, { dist }) => {
	try {
		return templates(a, dist);
	} catch (error) {
		return fail((error as Error).message);
	}
};

export const TEMPLATE_COMMANDS = { template } satisfies Record<string, Command>;
