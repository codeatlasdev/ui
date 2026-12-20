import { afterEach, describe, expect, it } from "bun:test";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// #1978: `svelte-check --tsgo` writes a shadow of every .svelte file under .svelte-kit/.svelte-check and never
// removes the shadow of a deleted one, so a long-lived checkout kept failing `validate` on files that no longer exist.
const PKG = join(import.meta.dir, "../..");
const gone = join(PKG, ".svelte-kit/.svelte-check/svelte/src/lib/components/Gone");
afterEach(() => rmSync(gone, { recursive: true, force: true }));

describe("bun run check (#1978)", () => {
	it("does not type-check the shadow of a deleted .svelte file", () => {
		mkdirSync(gone, { recursive: true });
		writeFileSync(
			join(gone, "++Gone.svelte.ts"),
			"const n: number = 'not a number';\nexport {};\n"
		);
		const r = Bun.spawnSync(["bun", "run", "check"], { cwd: PKG, stdout: "pipe", stderr: "pipe" });
		const out = `${r.stdout}${r.stderr}`;
		expect(out).not.toContain("Gone.svelte");
		expect(r.exitCode).toBe(0);
	}, 120_000);
});
