import { afterAll, describe, expect, it } from "bun:test";
import { cpSync, mkdirSync, realpathSync, symlinkSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { cleanTmp, tmpDir } from "../_helpers/tmp";

afterAll(cleanTmp);

const pkgRoot = join(import.meta.dir, "../..");

/**
 * Runs the CLI the way `bunx` does: from a directory that holds a copy of the sources and no
 * `typescript` anywhere up its tree (the repo's node_modules is not copied). `--no-install`: without it
 * Bun auto-installs the missing package on CI and the test never sees it missing.
 */
function runCli(args: string[], project: Record<string, string> = {}) {
	const root = tmpDir("ca-nots-");
	const cli = join(root, "cli");
	mkdirSync(join(cli, "bin"), { recursive: true });
	cpSync(join(pkgRoot, "src/cli"), join(cli, "src/cli"), { recursive: true });
	// `doctor` and `tokens import` read the i18n catalog and the palette math; the bundle inlines them.
	cpSync(join(pkgRoot, "migrations"), join(cli, "migrations"), { recursive: true });
	cpSync(join(pkgRoot, "src/lib/i18n"), join(cli, "src/lib/i18n"), { recursive: true });
	cpSync(join(pkgRoot, "src/lib/utils"), join(cli, "src/lib/utils"), { recursive: true });
	// `lint` reads the breakpoint scale from the same file the components do.
	mkdirSync(join(cli, "src/lib/components/Layout"), { recursive: true });
	cpSync(
		join(pkgRoot, "src/lib/components/Layout/breakpoints.ts"),
		join(cli, "src/lib/components/Layout/breakpoints.ts")
	);
	// `lint` (mixed-pair) reads the contrast pair registry: plain data, no imports.
	mkdirSync(join(cli, "src/lib/theme"), { recursive: true });
	cpSync(
		join(pkgRoot, "src/lib/theme/contrast-pairs.ts"),
		join(cli, "src/lib/theme/contrast-pairs.ts")
	);
	// `audit`, `compare` and `init` read the viewport table (plain data, no imports).
	mkdirSync(join(cli, "src/lib/testing"), { recursive: true });
	cpSync(join(pkgRoot, "src/lib/testing/viewports.ts"), join(cli, "src/lib/testing/viewports.ts"));
	cpSync(join(pkgRoot, "src/lib/testing/parts.ts"), join(cli, "src/lib/testing/parts.ts"));
	cpSync(
		join(pkgRoot, "src/lib/testing/nav-routes.ts"),
		join(cli, "src/lib/testing/nav-routes.ts")
	);
	// `tokens import` derives presets with the palette math, which reads the shipped tones (plain data).
	cpSync(
		join(pkgRoot, "src/lib/theme/semantic-tones.ts"),
		join(cli, "src/lib/theme/semantic-tones.ts")
	);
	// `doctor` and `check` read the table of entry points and their optional peers (plain data).
	cpSync(
		join(pkgRoot, "src/lib/integrations/optional-peers.ts"),
		join(cli, "src/lib/integrations/optional-peers.ts")
	);
	// `check` reports under the ids of the rules registry (plain data; its type imports are erased).
	cpSync(join(pkgRoot, "src/lib/rules"), join(cli, "src/lib/rules"), { recursive: true });
	cpSync(join(pkgRoot, "bin/codeatlas-ui.ts"), join(cli, "bin/codeatlas-ui.ts"));
	// The published bundle inlines magic-string and keeps svelte as a peer: only typescript is absent.
	// A junction on Windows (a symlink needs a privilege there); the type is ignored elsewhere.
	mkdirSync(join(cli, "node_modules"), { recursive: true });
	for (const dep of ["magic-string", "svelte", "esm-env", "smol-toml"])
		symlinkSync(
			realpathSync(join(pkgRoot, "node_modules", dep)),
			join(cli, "node_modules", dep),
			"junction"
		);
	const app = join(root, "app");
	for (const [path, content] of Object.entries(project)) {
		mkdirSync(dirname(join(app, path)), { recursive: true });
		writeFileSync(join(app, path), content);
	}
	mkdirSync(app, { recursive: true });
	const r = Bun.spawnSync(["bun", "--no-install", join(cli, "bin/codeatlas-ui.ts"), ...args], {
		cwd: app,
		env: { ...process.env, NODE_PATH: "" },
	});
	return { code: r.exitCode, out: `${r.stdout}${r.stderr}` };
}

describe("migrate without typescript", () => {
	it("prints the install hint instead of a module-resolution crash", () => {
		const r = runCli(["migrate", "--from", "4", "."]);
		expect(r.out).toContain("migrate needs typescript 5 or 6");
		expect(r.out).not.toContain("Cannot find package");
		expect(r.code).toBe(1);
	});

	it("init still works without typescript", () => {
		const r = runCli(["init"], { "package.json": "{}" });
		expect(r.out).not.toContain("Cannot find package");
	});
});
