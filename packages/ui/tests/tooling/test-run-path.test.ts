import { afterAll, describe, expect, it } from "bun:test";
import { delimiter, join } from "node:path";
import { cleanTmp, tmpDir } from "../_helpers/tmp";

// scripts/test/test-run.ts puts every node_modules/.bin from the cwd up to the repo root on PATH, so `vitest` and
// `playwright` start like under `bun run` (the land gate calls it from `sh`). Joined with ":" on
// Windows, whose delimiter is ";", the whole PATH became one entry and no binary started (#1248).
const ROOT = join(import.meta.dir, "../../../..");
const SCRIPT = join(ROOT, "scripts/test/test-run.ts");
afterAll(cleanTmp);

describe("test-run PATH", () => {
	it("starts a binary that only node_modules/.bin has", () => {
		const env: Record<string, string> = {};
		for (const [k, v] of Object.entries(process.env)) {
			if (v === undefined || /^path$/i.test(k) || k.startsWith("CA_TEST_")) continue;
			env[k] = v;
		}
		// Timings of its own: not those of the run that started this suite, and a nested run leaves the real caches alone.
		env.CA_TEST_TIMINGS = join(tmpDir("ca-path-"), "timings.jsonl");
		env.PATH = (process.env.PATH ?? "")
			.split(delimiter)
			.filter((p) => !p.includes("node_modules"))
			.join(delimiter);
		// `sg` is a small native binary: `oxlint` starts Node and a 50 MB library, up to 4 s of the 5 on CI (#2757).
		const time = (label: string, cmd: string[], e = env) => {
			const t = performance.now();
			const out = Bun.spawnSync(cmd, { cwd: ROOT, env: e });
			console.log(`DIAG ${label} ${Math.round(performance.now() - t)} ms rc ${out.exitCode}`);
		};
		const bin = join(ROOT, "node_modules/.bin");
		for (const n of [1, 2]) {
			time(`true ${n}`, ["/usr/bin/true"]);
			time(`bun --version ${n}`, [process.execPath, "--version"]);
			time(`bun -e 0 ${n}`, [process.execPath, "-e", "0"]);
			time(`import caches ${n}`, [
				process.execPath,
				"-e",
				"await import('./scripts/lib/caches.ts')",
			]);
			time(`sg direct ${n}`, [join(bin, "sg"), "--version"]);
			time(`oxlint direct ${n}`, [join(bin, "oxlint"), "--version"], process.env as never);
			time(`test-run true ${n}`, [process.execPath, SCRIPT, "/usr/bin/true"]);
			time(`test-run sg ${n}`, [process.execPath, SCRIPT, "sg", "--version"]);
		}
		console.log("DIAG load", require("node:os").loadavg().join(" "));
		const r = Bun.spawnSync([process.execPath, SCRIPT, "sg", "--version"], { cwd: ROOT, env });
		expect(r.stderr.toString()).not.toContain("could not start");
		expect(r.stdout.toString()).toContain("ast-grep");
		expect(r.exitCode).toBe(0);
	}, 60_000);
});
