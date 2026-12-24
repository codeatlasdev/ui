import { afterAll, describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { init } from "../../src/cli/init.ts";
import { project as makeProject } from "../_helpers/project";
import { cleanTmp } from "../_helpers/tmp";

afterAll(cleanTmp);

const own = JSON.parse(readFileSync(join(import.meta.dir, "../../package.json"), "utf8"));
const RANGE = `^${own.version}`;
const ICONS = expect.stringMatching(/^\^?\d+\.\d+\.\d+/);
const run = (pkg: object, files: Record<string, string> = {}) => {
	const root = makeProject({ "package.json": JSON.stringify(pkg), ...files }, "ca-pkg-");
	const once = () => {
		const lines: string[] = [];
		init(root, { write: true, log: (l) => lines.push(l) });
		return lines.join("\n");
	};
	return {
		once,
		pkg: () => JSON.parse(readFileSync(join(root, "package.json"), "utf8")),
	};
};
const APPS = {
	SvelteKit: { "@sveltejs/kit": "^3.0.0", svelte: "^5.0.0" },
	Astro: { astro: "^7.0.0", "@astrojs/svelte": "^8.0.0", svelte: "^5.0.0" },
	"Vite + Svelte": { svelte: "^5.0.0", vite: "^8.0.0" },
};

describe("init adds the library the files it writes import (#2310)", () => {
	for (const [name, devDependencies] of Object.entries(APPS))
		it(`${name}: in dependencies, with the command to install it, once`, () => {
			const app = run({ devDependencies }, { "pnpm-lock.yaml": "" });
			expect(app.once()).toContain("pnpm install");
			// The recipes import the icons, and an isolated install does not expose the library's own copy (#2797).
			expect(app.pkg().dependencies).toEqual({
				"@codeatlasdev/ui": RANGE,
				"@lucide/svelte": ICONS,
			});
			expect(app.once()).not.toContain("pnpm install");
		});

	it("a new project with no lockfile gets the command of whoever runs it", () => {
		const before = process.env.npm_config_user_agent;
		process.env.npm_config_user_agent = "npm/11.0.0 node/v26.0.0";
		try {
			expect(run({ devDependencies: APPS.SvelteKit }, { ".git/HEAD": "" }).once()).toContain(
				"run `npm install`"
			);
		} finally {
			if (before === undefined) delete process.env.npm_config_user_agent;
			else process.env.npm_config_user_agent = before;
		}
	});

	it("does not move the icons package an app already has", () => {
		const app = run({
			devDependencies: {
				...APPS.SvelteKit,
				"@codeatlasdev/ui": "^5.0.0",
				"@lucide/svelte": "^1.0.0",
			},
		});
		expect(app.once()).not.toContain("is new in package.json");
		expect(app.pkg().dependencies).toBeUndefined();
	});

	it("keeps the version and the place an app already has", () => {
		const app = run({
			devDependencies: { ...APPS.SvelteKit, "@codeatlasdev/ui": "workspace:*" },
		});
		app.once();
		expect(app.pkg().dependencies).toEqual({ "@lucide/svelte": ICONS });
		expect(app.pkg().devDependencies["@codeatlasdev/ui"]).toBe("workspace:*");
	});
});

describe("the package runs by its name (#2310)", () => {
	// `npx @codeatlasdev/ui` and `pnpm dlx @codeatlasdev/ui` start the bin called like the package without its scope;
	// with two other names they stop at "could not determine executable to run". Bun takes the first one.
	it("has a bin called ui, the CLI", () => {
		expect(own.bin.ui).toBe(own.bin["codeatlas-ui"]);
	});
});
