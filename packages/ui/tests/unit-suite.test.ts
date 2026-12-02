import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// `bun run validate` runs this suite everywhere, including the release job that installs no
// Playwright browsers (#331: the 4.4.0 release failed in Verify on a chromium.launch() here).
// Tests that need a real browser are named `*.e2e.ts` and run with `bun run test:browser`.
describe("unit suite", () => {
	it("no test file launches a browser", () => {
		const self = import.meta.file;
		const offenders = [...new Bun.Glob("*.{test,slow}.ts").scanSync(import.meta.dir)].filter(
			(file) =>
				file !== self &&
				/from\s+["'](?:playwright|@playwright\/test)["']|\b(?:chromium|webkit|firefox)\.launch\(/.test(
					readFileSync(join(import.meta.dir, file), "utf8")
				)
		);
		expect(offenders).toEqual([]);
	});

	// #568: a fixed `setTimeout` sleep in a component test costs wall time on every run and flakes under
	// load. Await a condition (`expect.poll`, `settled()`), or install a fake clock BEFORE render. A
	// sleep that is truly needed carries `real-time:` and the reason on the line above it.
	it("no component test sleeps on a real timer", () => {
		const root = join(import.meta.dir, "../src");
		const offenders: string[] = [];
		for (const file of new Bun.Glob("**/*.svelte.test.ts").scanSync(root)) {
			const lines = readFileSync(join(root, file), "utf8").split("\n");
			lines.forEach((line, i) => {
				if (
					/new Promise\(\(?\w*\)? => setTimeout\(/.test(line) &&
					!/real-time:/.test(lines[i - 1] ?? "")
				)
					offenders.push(`${file}:${i + 1}`);
			});
		}
		expect(offenders).toEqual([]);
	});

	// #1428: while a locator action (`hover`, `click`, `fill`…) is pending, Vitest's browser runner moves
	// an installed fake clock 50 ms for every 50 real ms (`advanceFakeTimersWhilePending`), so a timer
	// armed by the action can fire before the test advances the clock: "still closed after delay - 1"
	// flaked under load. Arm it with `pointer(el, type)` from tests/pointer.ts (the event, no round trip)
	// or restore real timers before the action. An action that is safe under the moving clock (it only
	// fakes `Date`, or nothing waits on a deadline) carries `fake-clock-action:` and why on the line above.
	it("no locator action runs under a fake clock", () => {
		const root = join(import.meta.dir, "../src");
		const ACTION =
			/\.(hover|unhover|click|dblClick|tripleClick|fill|clear|selectOptions|dropTo|upload)\(/;
		const offenders: string[] = [];
		for (const file of new Bun.Glob("**/*.svelte.test.ts").scanSync(root)) {
			const lines = readFileSync(join(root, file), "utf8").split("\n");
			let fake = false;
			lines.forEach((line, i) => {
				if (/vi\.useFakeTimers\(/.test(line)) fake = true;
				else if (/vi\.useRealTimers\(|^\s*(it|test)\(/.test(line)) fake = false;
				else if (
					fake &&
					ACTION.test(line) &&
					// `.element().click()` is a DOM call, no round trip.
					!/\.element\(\)/.test(line) &&
					!/fake-clock-action:/.test(lines[i - 1] ?? "")
				)
					offenders.push(`${file}:${i + 1}`);
			});
		}
		expect(offenders).toEqual([]);
	});

	// #529: raw `mkdtempSync(join(tmpdir(), …))` left 51k directories in $TMPDIR. Use `tmpDir()` and
	// `afterAll(cleanTmp)` from ./tmp, or remove the directory yourself with `rmSync`.
	it("every test file that makes a temp directory removes it", () => {
		const offenders = [...new Bun.Glob("*.{test,slow,e2e}.ts").scanSync(import.meta.dir)].filter(
			(file) => {
				const src = readFileSync(join(import.meta.dir, file), "utf8");
				if (file === import.meta.file || file === "tmp.ts") return false;
				if (/\btmpDir\(/.test(src)) return !/\bafterAll\(cleanTmp\)/.test(src);
				return /\bmkdtemp(?:Sync)?\(/.test(src) && !/\brmSync\(/.test(src);
			}
		);
		expect(offenders).toEqual([]);
	});

	// #1354: the DOM layer (`bun run test:dom`, happy-dom) has no top layer, layout, popover or real pointer. A
	// `*.dom.test.ts` that reaches for the browser runner would fail there (or worse, pass by accident): what needs
	// the browser goes in the `*.svelte.test.ts` next to it.
	it("no DOM-layer test imports the browser runner", () => {
		const root = join(import.meta.dir, "../src");
		const offenders: string[] = [];
		for (const file of new Bun.Glob("**/*.dom.test.ts").scanSync(root)) {
			const src = readFileSync(join(root, file), "utf8");
			if (
				/from\s+["'](?:vitest|vitest\/browser|vitest-browser-svelte|@vitest\/[^"']+|playwright|@playwright\/test)["']/.test(
					src
				) ||
				/\bpage\.(?:viewport|getBy\w+|screenshot)\(|\bcdp\(\)/.test(src)
			)
				offenders.push(file);
		}
		expect(offenders).toEqual([]);
	});

	it("the DOM layer finds its pilot tests, and test:unit does not run them", () => {
		const root = join(import.meta.dir, "../src");
		expect([...new Bun.Glob("**/*.dom.test.ts").scanSync(root)].length).toBeGreaterThan(0);
		// `bunfig.toml` roots `bun test` at packages/ui/tests: a `*.dom.test.ts` under src/ is not picked up there.
		const bunfig = readFileSync(join(import.meta.dir, "../../../bunfig.toml"), "utf8");
		expect(bunfig).toMatch(/root\s*=\s*"packages\/ui\/tests"/);
	});

	// #1654: `bun test --shard` splits by file count, not by time, so the files that take seconds (CI runs 4x slower
	// than a laptop) land together and one shard ran at 24 s of its 30 s budget. A unit file does not build the manifest
	// (1.5 to 2.5 s a call: a TypeScript program over every entry); that file is a `*.slow.ts`, which `validate` runs
	// (scripts/validate.ts) and the CI shards do not.
	it("no unit file builds the manifest: a file that does is a *.slow.ts", () => {
		const offenders = [...new Bun.Glob("*.test.ts").scanSync(import.meta.dir)].filter(
			(file) =>
				file !== import.meta.file &&
				/\bbuildManifest\(/.test(readFileSync(join(import.meta.dir, file), "utf8"))
		);
		expect(offenders).toEqual([]);
	});
});
