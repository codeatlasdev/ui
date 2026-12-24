import { afterAll, describe, expect, it } from "bun:test";
import {
	existsSync,
	globSync,
	mkdirSync,
	readFileSync,
	rmSync,
	symlinkSync,
	writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { RECIPE_PAGES } from "../../scripts/recipes.ts";
import { built, installBuilt, NM, PKG } from "../_helpers/consumer.ts";
import { project } from "../_helpers/project.ts";
import { cleanTmp } from "../_helpers/tmp.ts";

// #2804: the app `init --write` leaves, with every recipe pasted into it in page order, type-checks. Only what a
// reader is told: the files under their path headers, `add inside m` lines added to init's messages.ts, and the
// packages named in a `bun add`.

const DOCS = join(PKG, "../../site/src/content/docs");

/** Peers and dependencies of the library that an app sees only after its own `bun add` (Bun's isolated installs). */
const OPTIONAL = ["@lucide", "@tanstack", "@deck.gl", "echarts", "maplibre-gl"];
/** A fence that opens with its path: a file of the app. */
const HEADER = /^(?:<!-- |\/\/ |\/\* )(src\/[^\s:*]+\.(?:svelte|ts|css))(?=[\s:]|$)/;
const ADD = "// src/lib/messages.ts: add inside m";

function run(cwd: string, args: string[]): { code: number; text: string } {
	const p = Bun.spawnSync([process.execPath, ...args], { cwd, stdout: "pipe", stderr: "pipe" });
	return { code: p.exitCode ?? 1, text: `${p.stdout}${p.stderr}` };
}

/** A route file's place in the app: its path without the `(group)` folders. */
const url = (path: string) => path.replaceAll("\\", "/").replace(/\/\([^/]+\)/g, "");

function write(root: string, path: string, content: string): void {
	mkdirSync(dirname(join(root, path)), { recursive: true });
	writeFileSync(join(root, path), content);
}

/** An app as `sv create` leaves it, then `init --write`. */
function newApp(): string {
	const root = project(
		{
			"package.json": JSON.stringify({
				name: "recipes-app",
				private: true,
				type: "module",
				devDependencies: { "@sveltejs/kit": "^3.0.0", svelte: "^5.0.0", vite: "^8.0.0" },
			}),
			"src/routes/+page.svelte": "<h1>Welcome to SvelteKit</h1>\n",
		},
		"ca-recipes-"
	);
	installBuilt(root, OPTIONAL);
	const own = join(root, "node_modules/@codeatlasdev/ui/node_modules/@lucide");
	mkdirSync(own, { recursive: true });
	symlinkSync(join(NM, "@lucide/svelte"), join(own, "svelte"), "dir");
	const init = run(root, [join(PKG, "dist/bin/codeatlas-ui.js"), "init", "--write"]);
	if (init.code !== 0) throw new Error(init.text);
	return root;
}

function paste(root: string): void {
	const installs = new Set<string>();
	let replaced = 0;
	for (const slug of RECIPE_PAGES) {
		const page = readFileSync(join(DOCS, `${slug}.mdx`), "utf8");
		for (const m of page.matchAll(/\bbun add ([^`\n]+)/g))
			for (const name of m[1].split(/\s+/)) installs.add(name);
		for (const [, code] of page.matchAll(/^```(?:svelte|ts|css)\n([\s\S]*?)^```$/gm)) {
			const path = HEADER.exec(code)?.[1];
			if (!path) continue;
			const file = join(root, path);
			const old = existsSync(file) ? readFileSync(file, "utf8") : undefined;
			if (code.startsWith(ADD)) {
				const at = old?.lastIndexOf("} as const;") ?? -1;
				if (at < 0) throw new Error(`${slug}: no messages.ts to add to`);
				write(root, path, `${old?.slice(0, at)}${code.slice(ADD.length + 1)}${old?.slice(at)}`);
				continue;
			}
			// Two recipes of one URL are alternatives (the pages say which file to replace or delete):
			// the earlier one stays checked under another name.
			const rivals = path.startsWith("src/routes/")
				? globSync("src/routes/**/+*", { cwd: root }).filter((f) => url(f) === url(path))
				: [];
			for (const rival of rivals) {
				const was = readFileSync(join(root, rival), "utf8");
				if (was === code) continue;
				write(root, `src/earlier/${replaced++}-${rival.split("/").at(-1)}`, was);
				rmSync(join(root, rival));
			}
			write(root, path, code);
		}
	}
	for (const name of installs) {
		const at = join(root, "node_modules", name);
		if (existsSync(at) || !existsSync(join(NM, name))) continue;
		mkdirSync(dirname(at), { recursive: true });
		symlinkSync(join(NM, name), at, "dir");
	}
}

afterAll(cleanTmp);

describe("the recipes, pasted in order on a new app (#2804)", () => {
	it("type-check", () => {
		if (!built) throw new Error("dist/ is missing: run `bun run build` in packages/ui");
		const root = newApp();
		paste(root);
		expect(globSync("src/routes/**/+page.svelte", { cwd: root }).length).toBeGreaterThan(10);
		const sync = run(root, [join(root, "node_modules/@sveltejs/kit/svelte-kit.js"), "sync"]);
		expect(sync.code, sync.text).toBe(0);
		const check = run(root, [
			join(NM, "svelte-check/bin/svelte-check"),
			"--tsconfig",
			"./tsconfig.json",
			"--output",
			"machine",
		]);
		expect(check.text).toContain("COMPLETED");
		expect(check.text.split("\n").filter((l) => / ERROR /.test(l))).toEqual([]);
	}, 120_000);
});
