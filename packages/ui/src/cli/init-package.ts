// The app's package.json: every file init writes imports the library, so the app must depend on it (#2310).
import { packageVersion } from "./agents/skills.ts";
import { type Pkg, readDeps, type Step } from "./init-shared.ts";
import { installCommand } from "./optional-peers.ts";

const NAME = "@codeatlasdev/ui";

type AppPkg = Pkg & { imports?: Record<string, string>; scripts?: Record<string, string> };

/**
 * Adds the library to `dependencies` when the app does not list it. For SvelteKit also `scripts.prepare`, which runs
 * `svelte-kit sync` after every install (without the generated types svelte-check cannot resolve `$app/tsconfig` on
 * Kit 3 or `.svelte-kit/tsconfig.json` on Kit 2 on a fresh clone), and `imports["#lib/*"]` (#515). Anything the app
 * already has is kept, never replaced.
 */
export function packageStep(root: string, kit = false): Step {
	const missing = !(NAME in (readDeps(root) ?? {}));
	const range = `^${packageVersion()}`;
	return {
		path: "package.json",
		patch: (src) => {
			const pkg: AppPkg = JSON.parse(src);
			const next = { ...pkg };
			if (missing) next.dependencies = { ...pkg.dependencies, [NAME]: range };
			if (kit && !(pkg.imports && "#lib/*" in pkg.imports))
				next.imports = { ...pkg.imports, "#lib/*": "./src/lib/*" };
			if (kit && !pkg.scripts?.prepare)
				next.scripts = { ...pkg.scripts, prepare: "svelte-kit sync" };
			if (Object.keys(next).every((k) => next[k as keyof AppPkg] === pkg[k as keyof AppPkg]))
				return src;
			const indent = src.match(/^(\s+)"/m)?.[1] ?? "\t";
			return `${JSON.stringify(next, null, indent)}\n`;
		},
		changeNote: missing
			? `${NAME} ${range} is new in package.json: run \`${installCommand(root)}\` before you start the app.`
			: undefined,
	};
}
