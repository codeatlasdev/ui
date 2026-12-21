import { afterEach, describe, expect, it } from "bun:test";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import pkg from "../../package.json" with { type: "json" };

// #2146: the watcher rewrites dist/ without the later build steps (deep icon imports, manifest, skills). With the stamp
// of the last full build still there, the next build says "dist is current" and every test that reads dist/ fails.
const dir = mkdtempSync(join(tmpdir(), "ca-build-watch-"));
afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe("build:watch (#2146)", () => {
	it.skipIf(process.platform === "win32")("drops the stamp of the full build", () => {
		const bin = join(dir, "node_modules/.bin");
		mkdirSync(bin, { recursive: true });
		mkdirSync(join(dir, "dist"));
		const stamp = join(dir, "dist/.ca-input-hash");
		writeFileSync(stamp, "key");
		writeFileSync(
			join(dir, "package.json"),
			JSON.stringify({ scripts: { "build:watch": pkg.scripts["build:watch"] } })
		);
		// Stands in for the real watcher, which never exits.
		writeFileSync(join(bin, "svelte-package"), "#!/bin/sh\necho watching\n");
		chmodSync(join(bin, "svelte-package"), 0o755);

		const r = Bun.spawnSync([process.execPath, "run", "build:watch"], { cwd: dir });
		expect(r.stdout.toString()).toContain("watching");
		expect(existsSync(stamp)).toBe(false);
	});
});
