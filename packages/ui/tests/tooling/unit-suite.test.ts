import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// What a test file may contain (no browser launch, no real sleeps, temp dirs removed, no manifest build in a unit
// file, no browser runner in a DOM-layer test) is checked by the ast-grep rules in scripts/lint/ast-grep/rules
// (`bun run lint:ast`). This suite keeps what is about files existing, which a code rule cannot see.
describe("unit suite", () => {
	// #1769: 5.x runs no Playwright. A browser component test (`*.svelte.test.ts`, `*.vrt.test.ts`, Vitest browser mode)
	// or a site spec would need it back: a test goes in the unit suite or the DOM layer (`*.dom.test.ts`, happy-dom).
	it("no browser test or Playwright config comes back", () => {
		const repo = join(import.meta.dir, "../../../..");
		const offenders = [
			...new Bun.Glob("packages/ui/src/**/*.{svelte,vrt,bench}.test.ts").scanSync(repo),
			...new Bun.Glob("site/{src,tests,scripts}/**/*.spec.ts").scanSync(repo),
			...new Bun.Glob("{site,packages/ui}/playwright.config.ts").scanSync(repo),
		];
		expect(offenders).toEqual([]);
	});

	it("the DOM layer finds its pilot tests, and test:unit does not run them", () => {
		const root = join(import.meta.dir, "../../src");
		expect([...new Bun.Glob("**/*.dom.test.ts").scanSync(root)].length).toBeGreaterThan(0);
		// `bunfig.toml` roots `bun test` at packages/ui/tests: a `*.dom.test.ts` under src/ is not picked up there.
		const bunfig = readFileSync(join(import.meta.dir, "../../../../bunfig.toml"), "utf8");
		expect(bunfig).toMatch(/root\s*=\s*"packages\/ui\/tests"/);
	});
});
