/**
 * `bun run build` of the package: `svelte-package`, prune, deep icon imports, manifest, equivalents, skills, templates, bin. When the bytes of every input
 * are the same as the last build that finished, `dist/` is already what the build would write, and the build says
 * so and stops: the land gate builds the package, then `validate` on the push builds it again, and every fresh
 * worktree starts without one (9.6 of its 12.7 s is `svelte-package`).
 *
 *   CA_BUILD_COLD=1   always build (the release gate sets it: a release is never built from a cache)
 *
 * The stamp is `dist/.ca-input-hash`, written after the last step succeeded, so a build that failed halfway
 * leaves no stamp and the next one runs. `build:watch` drops it too: the watcher runs only the first step (#2146). The key is `packages/ui/scripts/content-hash.ts`: the bytes on disk, uncommitted edits
 * included, plus the versions of the tools that transform them. `dist/` missing means no stamp, so it builds.
 * The generated files the manifest step writes into the tree (`site/public/api/v1`, the skill's API.md) are inputs
 * of nothing here and unchanged when the inputs are, so skipping them leaves the tree as a build would.
 */
import { existsSync, writeFileSync } from "node:fs";
import { delimiter, join } from "node:path";
import { cli } from "../../../scripts/lib/cli.ts";
import { INPUTS, PKG, ROOT, toolVersions } from "./build-inputs.ts";
import { contentKey, upToDate } from "./content-hash.ts";

cli({
	usage: `usage: bun run build:pkg   build packages/ui/dist; stops at once when no input changed
CA_BUILD_COLD=1 always builds.`,
});

const stamp = join(PKG, "dist/.ca-input-hash");

const key = contentKey(ROOT, INPUTS, toolVersions());
if (!process.env.CA_BUILD_COLD && existsSync(join(PKG, "dist/index.js")) && upToDate(stamp, key)) {
	console.log(
		`build: dist is current (inputs ${key.slice(0, 10)}); CA_BUILD_COLD=1 forces a build`
	);
	process.exit(0);
}

const steps = [
	["svelte-package", "-i", "src/lib"],
	["bun", "scripts/prune-dist.ts", "dist"],
	["bun", "scripts/deep-icon-imports.ts", "dist"],
	["bun", "scripts/build-manifest.ts"],
	["bun", "scripts/build-equivalents.ts"],
	["bun", "scripts/build-skills.ts"],
	["bun", "scripts/build-templates.ts"],
	["bun", "scripts/build-bin.ts"],
];
const bins = [join(PKG, "node_modules/.bin"), join(ROOT, "node_modules/.bin")].join(delimiter);
for (const cmd of steps) {
	const p = Bun.spawnSync(cmd, {
		cwd: PKG,
		stdio: ["inherit", "inherit", "inherit"],
		// `svelte-package` is a package binary: resolve it as `bun run` does, so the script also works run directly
		env: { ...process.env, PATH: [bins, process.env.PATH].join(delimiter) },
	});
	if (p.exitCode !== 0) process.exit(p.exitCode ?? 1);
}
// the manifest step rewrites tracked inputs (API.md, the index): stamp what is on disk NOW, not what we hashed first
writeFileSync(stamp, contentKey(ROOT, INPUTS, toolVersions()));
