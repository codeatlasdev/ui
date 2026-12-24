// The app's package.json: every file init writes imports the library, so the app must depend on it (#2310).
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { packageRoot, packageVersion } from "./agents/skills.ts";
import { type Pkg, readDeps, type Step } from "./init-shared.ts";
import { installCommand } from "./optional-peers.ts";

const NAME = "@codeatlasdev/ui";
/** The recipes import the icons, and an isolated install does not expose the library's own copy (#2797). */
const ICONS = "@lucide/svelte";

/** The version the library depends on; in this repository that is a catalog entry, so the installed one. */
function iconsRange(): string {
	const root = packageRoot();
	const { dependencies } = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
	const declared: string = dependencies[ICONS];
	if (/^\d/.test(declared)) return `^${declared}`;
	for (let dir = root; ; dir = dirname(dir)) {
		const file = join(dir, "node_modules", ICONS, "package.json");
		if (existsSync(file)) return `^${JSON.parse(readFileSync(file, "utf8")).version}`;
		if (dirname(dir) === dir) return declared;
	}
}

type AppPkg = Pkg & { imports?: Record<string, string>; scripts?: Record<string, string> };

/**
 * Adds the library to `dependencies` when the app does not list it. For SvelteKit also `scripts.prepare`, which runs
 * `svelte-kit sync` after every install (without the generated types svelte-check cannot resolve `$app/tsconfig` on
 * Kit 3 or `.svelte-kit/tsconfig.json` on Kit 2 on a fresh clone), and `imports["#lib/*"]` (#515). Anything the app
 * already has is kept, never replaced.
 */
export function packageStep(root: string, kit = false): Step {
	const have = readDeps(root) ?? {};
	const added = [
		...(NAME in have ? [] : [[NAME, `^${packageVersion()}`]]),
		...(ICONS in have ? [] : [[ICONS, iconsRange()]]),
	];
	return {
		path: "package.json",
		patch: (src) => {
			const pkg: AppPkg = JSON.parse(src);
			const next = { ...pkg };
			if (added.length) next.dependencies = { ...pkg.dependencies, ...Object.fromEntries(added) };
			if (kit && !(pkg.imports && "#lib/*" in pkg.imports))
				next.imports = { ...pkg.imports, "#lib/*": "./src/lib/*" };
			if (kit && !pkg.scripts?.prepare)
				next.scripts = { ...pkg.scripts, prepare: "svelte-kit sync" };
			if (Object.keys(next).every((k) => next[k as keyof AppPkg] === pkg[k as keyof AppPkg]))
				return src;
			const indent = src.match(/^(\s+)"/m)?.[1] ?? "\t";
			return `${JSON.stringify(next, null, indent)}\n`;
		},
		changeNote: added.length
			? `${added.map((d) => d.join(" ")).join(" and ")} ${added.length === 1 ? "is" : "are"} new in package.json: run \`${installCommand(root)}\` before you start the app.`
			: undefined,
	};
}
