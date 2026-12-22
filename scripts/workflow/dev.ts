import { cli } from "../lib/cli.ts";

// `bun dev`: package watcher (svelte-package --watch) + docs site. The site resolves
// @codeatlasdev/ui from packages/ui/dist, so library edits need the watcher running.
//
// The full package build runs first, every time: it is content-hashed (0.1 s when nothing changed) and
// it is the only step that writes the manifest, `components.json` and `bin`, which the site reads. The
// watcher then runs with `--preserve-output`: without it, its first pass deletes dist/ and copies it
// back file by file while the site's `predev` (brand.ts) imports dist/integrations/astro/index.js, which then fails on a
// half-copied tree ("Cannot find module './seo/aeo.js'").
// `bun install` first: a checkout that changed branch keeps the old node_modules, and the build then fails
// on a dependency the new lockfile added (`Could not resolve "smol-toml"`). Under a second when current.
cli({ usage: "usage: bun run dev   package watcher + docs site on http://127.0.0.1:4321" });
const io = ["inherit", "inherit", "inherit"] as const;
for (const cmd of [
	["bun", "install"],
	["bun", "run", "--cwd", "packages/ui", "build"],
]) {
	const step = Bun.spawnSync(cmd, { stdio: io });
	if (step.exitCode !== 0) process.exit(step.exitCode ?? 1);
}
// The package watcher scans src/lib, test artifacts included: a test run that deletes its `__traces__`
// while the watcher reads them kills it with ENOENT (svelte-package does not tolerate a vanishing file), and
// the site then serves a dist that no longer follows the source. It is restarted, with a short pause, as
// long as the site lives; a watcher that dies again within a second is a real failure and stops everything.
let stopping = false;
const spawnWatcher = () =>
	Bun.spawn(["bun", "run", "--cwd", "packages/ui", "build:watch"], { stdio: io });
let watcher = spawnWatcher();
const watch = async (): Promise<number> => {
	for (;;) {
		const started = Date.now();
		const code = await watcher.exited;
		if (stopping) return code;
		if (Date.now() - started < 1000) return code || 1;
		console.error(`dev: package watcher exited (${code}); restarting it`);
		await Bun.sleep(300);
		watcher = spawnWatcher();
	}
};
// --ignore-lock keeps Astro in the foreground (it auto-backgrounds under AI agents) so this
// script owns its lifetime. --port: 4321 (atlas.yaml `services.site.port`) plus the offset atlas gives each
// worktree (ATLAS_PORT_OFFSET: 100, 200, ...), where atlas probes it. Not the generic PORT: atlas passes the
// shell's environment through, and a PORT exported for another project would move the site off the probe.
// --host 127.0.0.1: on macOS `localhost` resolves to ::1 first and Astro listened there only, while atlas probes
// 127.0.0.1, so the service sat in `starting` with the site up. Browsers reach `localhost` on either.
const site = Bun.spawn(
	[
		"bun",
		"run",
		"--cwd",
		"site",
		"dev",
		"--ignore-lock",
		"--port",
		String(4321 + Number(process.env.ATLAS_PORT_OFFSET ?? 0)),
		"--host",
		"127.0.0.1",
	],
	{ stdio: io }
);
const stop = (code: number) => {
	stopping = true;
	watcher.kill();
	site.kill();
	process.exit(code);
};
process.on("SIGINT", () => stop(0));
process.on("SIGTERM", () => stop(0));
const code = await Promise.race([watch(), site.exited]);
stop(code ?? 1);
