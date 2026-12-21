import { describe, expect, it } from "bun:test";
import { join } from "node:path";

// #2057: run from the repository root, `bun test` also loads bunfig.toml's unit preload, whose server-side
// compiler for `.svelte.ts` rune modules was registered first and won over the DOM layer's client one: the
// component's i18n state was a server module and Button's "Finished loading" was never announced. A DOM test file
// must pass alone from the root as it does inside `bun run test:dom`.
const ROOT = join(import.meta.dir, "../../../..");

describe("DOM layer from the repository root (#2057)", () => {
	it("a component test file passes alone with the unit preload loaded too", () => {
		const run = Bun.spawnSync(
			[
				process.execPath,
				"test",
				"--conditions",
				"browser",
				"--preload",
				"./packages/ui/tests/_helpers/dom-layer/preload.ts",
				"./packages/ui/src/lib/components/Button/Button.dom.test.ts",
			],
			{ cwd: ROOT, env: { ...process.env, FORCE_COLOR: "0" } }
		);
		const out = `${run.stdout}${run.stderr}`;
		expect(out).toMatch(/\b0 fail\b/);
		expect(run.exitCode).toBe(0);
	}, 30_000);

	it("a plain `bun test` on it names the command that works (#2156)", () => {
		const file = "packages/ui/src/lib/components/MasterDetail/MasterDetail.ssr.test.ts";
		const run = Bun.spawnSync([process.execPath, "test", `./${file}`], { cwd: ROOT });
		expect(`${run.stderr}`).toContain(`needs the ssr layer. Run it with:\n  bun run test ${file}`);
		expect(run.exitCode).toBe(1);
	}, 30_000);
});
