/**
 * The test layers, and which one a file belongs to: the only place that knows the flags each needs (#2156).
 * `bun run test` runs them all, `bun run test <file>` the layer of that file.
 */
import { existsSync, statSync } from "node:fs";

export interface Layer {
	name: "unit" | "site" | "dom" | "ssr";
	/** Where `bun test` runs, relative to the repository root. */
	cwd: string;
	/** Flags of the layer, before any file. */
	flags: string[];
	/** The whole layer: what follows the flags when no file is named. */
	all: string[];
	/** Its test files, as globs from the repository root. */
	files: string[];
	/** Files that run only when named (`validate` and `test:fixtures` run them all). */
	named?: string[];
}

const UNIT = "packages/ui/tests/**/*";

export const LAYERS: readonly Layer[] = [
	{
		name: "unit",
		cwd: ".",
		flags: [],
		all: ["--parallel", "--timings=.bun-test-timings.json"],
		files: [`${UNIT}.test.ts`],
		named: [`${UNIT}.slow.ts`, `${UNIT}.e2e.ts`],
	},
	{
		name: "site",
		cwd: "site",
		flags: [],
		all: ["./functions"],
		files: ["site/functions/**/*.test.ts"],
	},
	{
		name: "dom",
		cwd: "packages/ui",
		flags: ["--conditions", "browser", "--preload", "./tests/_helpers/dom-layer/preload.ts"],
		all: [".dom.test.ts"],
		files: ["packages/ui/src/**/*.dom.test.ts"],
	},
	{
		name: "ssr",
		cwd: "packages/ui",
		flags: ["--preload", "./tests/_helpers/ssr-layer/preload.ts"],
		all: [".ssr.test.ts"],
		files: ["packages/ui/src/**/*.ssr.test.ts"],
	},
];

/** Flags of `bun test` that take their value as the next argument. */
const TAKES_VALUE = new Set(["-t", "--test-name-pattern", "--timeout", "--bail", "--reporter"]);

/** What was asked for, apart: flags go to every layer, the rest names tests. */
export function splitArgs(argv: string[]): { flags: string[]; targets: string[] } {
	const flags: string[] = [];
	const targets: string[] = [];
	for (let i = 0; i < argv.length; i++) {
		if (!argv[i].startsWith("-")) targets.push(argv[i]);
		else {
			flags.push(argv[i]);
			if (TAKES_VALUE.has(argv[i]) && i + 1 < argv.length) flags.push(argv[++i]);
		}
	}
	return { flags, targets };
}

const scan = (globs: string[], root: string) =>
	globs.flatMap((g) => [...new Bun.Glob(g).scanSync(root)].map((f) => f.replaceAll("\\", "/")));

/** `target` as a path from the root: absolute, `./` and Windows spellings are the same file. */
const fromRoot = (target: string, root: string) => {
	const path = target.replaceAll("\\", "/");
	const base = `${root.replaceAll("\\", "/")}/`;
	return (path.startsWith(base) ? path.slice(base.length) : path).replace(/^\.\//, "");
};

/** The test files of one layer that `target` names: a file, a folder, or part of a path. */
function matches(layer: Layer, path: string, root: string): string[] {
	const named = scan(layer.named ?? [], root);
	const files = scan(layer.files, root);
	if (existsSync(`${root}/${path}`)) {
		if (statSync(`${root}/${path}`).isDirectory())
			return files.filter((f) => f.startsWith(`${path.replace(/\/$/, "")}/`));
		return [...files, ...named].filter((f) => f === path);
	}
	return files.filter((f) => f.includes(path));
}

export interface Plan {
	runs: { layer: Layer; files: string[] }[];
	/** Targets that name no test: an error, never a green run. */
	unmatched: string[];
}

/** Which files to run in which layer for these targets. */
export function plan(targets: string[], root: string): Plan {
	const found = new Map<Layer, Set<string>>();
	const unmatched: string[] = [];
	for (const target of targets) {
		let any = false;
		for (const layer of LAYERS) {
			for (const file of matches(layer, fromRoot(target, root), root)) {
				any = true;
				found.set(layer, (found.get(layer) ?? new Set()).add(file));
			}
		}
		if (!any) unmatched.push(target);
	}
	const runs = LAYERS.flatMap((layer) => {
		const files = found.get(layer);
		return files ? [{ layer, files: [...files].sort() }] : [];
	});
	return { runs, unmatched };
}

/** The `bun test` arguments of a layer: these files, or all of it. */
export function layerArgs(layer: Layer, flags: string[], files?: string[]): string[] {
	const prefix = layer.cwd === "." ? "" : `${layer.cwd}/`;
	const what = files ? files.map((f) => `./${f.slice(prefix.length)}`) : layer.all;
	return [...layer.flags, ...flags, ...what];
}
