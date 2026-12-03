import { describe, expect, it } from "bun:test";
import {
	affected,
	buildGraph,
	componentRuns,
	isSharedComponent,
	manifestReachesRuntime,
	resolveBudget,
	vrtRun,
	widenedBecause,
} from "../../../scripts/test-graph";

// scripts/test-graph.ts selects component tests by a static import graph, because Vitest's `--changed`
// selects every file in browser mode. Too wide a selection defeats it; too narrow hides a regression.
const graph = buildGraph();
const pick = (...changed: string[]) => [
	...affected(graph, [...graph.tests.browser, ...graph.tests.vrt], changed).keys(),
];
const dir = "packages/ui/src/lib/components";

describe("test-graph", () => {
	it("finds every test file", () => {
		expect(graph.tests.browser.length).toBeGreaterThan(150);
		expect(graph.tests.vrt.length).toBeGreaterThan(60);
	});

	it("a component reaches its own tests and its harnesses, and nothing unrelated", () => {
		const hit = pick(`${dir}/Avatar/Avatar.svelte`);
		expect(hit).toContain(`${dir}/Avatar/Avatar.svelte.test.ts`);
		expect(hit).toContain(`${dir}/Avatar/Avatar.vrt.test.ts`);
		expect(hit.some((t) => t.includes("/CommandPalette/"))).toBe(false);
		expect(hit.length).toBeLessThan(25);
	});

	it("reaches the tests of a component that renders the changed one", () => {
		// Button is rendered by many components; a change must reach their tests too
		const hit = pick(`${dir}/Button/Button.svelte`);
		expect(hit).toContain(`${dir}/Button/Button.svelte.test.ts`);
		expect(hit.length).toBeGreaterThan(20);
	});

	it("a stylesheet reaches the component that imports it", () => {
		const hit = pick(`${dir}/Dialog/dialog.css`);
		expect(hit).toContain(`${dir}/Dialog/Dialog.svelte.test.ts`);
	});

	it("a harness reaches only the tests that import it", () => {
		const hit = pick(`${dir}/Tabs/TabsMatrix.test.svelte`);
		expect(hit).toContain(`${dir}/Tabs/Tabs.vrt.test.ts`);
		expect(hit.length).toBeLessThan(5);
	});

	it("a changed screenshot reaches the test that took it", () => {
		const hit = pick(
			`${dir}/Tabs/__screenshots__/Tabs.vrt.test.ts/Tabs-dark-glass-chromium-darwin.png`
		);
		expect(hit).toEqual([`${dir}/Tabs/Tabs.vrt.test.ts`]);
	});

	it("a changed test file reaches itself", () => {
		expect(pick(`${dir}/Tabs/Tabs.svelte.test.ts`)).toEqual([`${dir}/Tabs/Tabs.svelte.test.ts`]);
	});

	it("an import cycle does not hide a dependent", () => {
		const cyc = {
			deps: new Map([
				["a.ts", new Set(["b.ts"])],
				["b.ts", new Set(["a.ts", "c.ts"])],
				["t.svelte.test.ts", new Set(["a.ts"])],
			]),
			tests: { browser: ["t.svelte.test.ts"], vrt: [], ssr: [] },
		};
		expect([...affected(cyc, cyc.tests.browser, ["c.ts"]).keys()]).toEqual(["t.svelte.test.ts"]);
	});

	it("keeps the barrel edge when a name cannot be traced, so the selection only grows", () => {
		// the package barrel is imported by name from a test or component: those names resolve to files
		expect(graph.deps.get("packages/ui/src/lib/index.ts")?.size ?? 0).toBeGreaterThan(50);
	});
});

describe("manifestReachesRuntime", () => {
	const pkg = (over: Record<string, unknown>) =>
		JSON.stringify({
			name: "@codeatlasdev/ui",
			scripts: { "build:watch": "svelte-package -i src/lib --watch" },
			dependencies: { esm: "1.0.0" },
			devDependencies: { vitest: "5.1.0" },
			exports: { ".": "./dist/index.js" },
			...over,
		});
	it("a change to scripts alone does not widen the run (it runs nothing the tests load)", () => {
		expect(
			manifestReachesRuntime(
				pkg({}),
				pkg({ scripts: { "build:watch": "svelte-package -i src/lib --watch --preserve-output" } })
			)
		).toBe(false);
	});
	it("dependencies, test tools and exports still widen it", () => {
		expect(manifestReachesRuntime(pkg({}), pkg({ dependencies: { esm: "1.1.0" } }))).toBe(true);
		expect(manifestReachesRuntime(pkg({}), pkg({ devDependencies: { vitest: "5.2.0" } }))).toBe(
			true
		);
		expect(manifestReachesRuntime(pkg({}), pkg({ exports: { ".": "./dist/main.js" } }))).toBe(true);
	});
	it("a manifest it cannot read counts as reaching", () => {
		expect(manifestReachesRuntime("{", pkg({}))).toBe(true);
	});
});

// The budget follows the scope of the selection. A dependency bump (happy-dom, #588) correctly selects every
// component test, and the full set alone is ~80 s (95 s at load 10.5), over the 60 s `changed` budget that
// assumed a narrow selection. Widened to all components: `landShared`; narrow: `changed` (dev) or `land`.
describe("resolveBudget", () => {
	const narrow = [`${dir}/Avatar/Avatar.svelte`];

	it("a narrow selection keeps its budget and has no widening reason", () => {
		expect(resolveBudget(narrow, false)).toBe("changed");
		expect(resolveBudget([`${dir}/Avatar/Avatar.svelte.test.ts`, "AGENTS.md"], false)).toBe(
			"changed"
		);
		expect(resolveBudget([], false)).toBe("changed");
		expect(resolveBudget(narrow, true)).toBe("land");
		expect(resolveBudget([], true)).toBe("land");
		expect(widenedBecause(narrow)).toBeUndefined();
	});

	it.each([
		"packages/ui/src/lib/styles/base.css",
		"packages/ui/src/lib/tokens/colors.ts",
		"packages/ui/src/lib/theme/index.ts",
		"packages/ui/src/lib/primitives/presence.svelte.ts",
		"packages/ui/tests/setup.browser.ts",
		"packages/ui/vite.config.ts",
		"packages/ui/package.json",
	])("%s widens to all components: landShared, dev run and land gate", (file) => {
		for (const land of [false, true])
			expect(resolveBudget([...narrow, file], land)).toBe("landShared");
		expect(widenedBecause([...narrow, file])).toBe(file);
	});

	it("a site file that reaches every page takes the shared budget for the full route sweep, but no component test imports it", () => {
		const file = "site/src/layouts/Base.astro";
		for (const land of [false, true])
			expect(resolveBudget([...narrow, file], land)).toBe("landShared");
		expect(widenedBecause([...narrow, file])).toBeUndefined();
	});

	it("a file the route map does not know widens too, and the reason names it", () => {
		const file = "packages/ui/src/lib/new-top-level-module.ts";
		expect(resolveBudget([file], false)).toBe("landShared");
		expect(widenedBecause([...narrow, file])).toBe(file);
		// An unknown site file still sweeps every route, but no component test can import it.
		expect(resolveBudget(["site/public/some-new-asset.svg"], false)).toBe("landShared");
		expect(widenedBecause([...narrow, "site/public/some-new-asset.svg"])).toBeUndefined();
	});

	it("isSharedComponent only flags what every component test renders through", () => {
		expect(isSharedComponent("packages/ui/src/lib/styles/base.css")).toBe(true);
		expect(isSharedComponent(`${dir}/Avatar/Avatar.svelte`)).toBe(false);
	});

	it("a test or harness in a shared directory is not itself shared", () => {
		for (const f of [
			"packages/ui/src/lib/actions/scroll-focusable.svelte.test.ts",
			"packages/ui/src/lib/actions/ScrollFocusableHarness.test.svelte",
			"packages/ui/src/lib/styles/default-style.svelte.test.ts",
		])
			expect(isSharedComponent(f)).toBe(false);
		expect(isSharedComponent("packages/ui/src/lib/actions/scroll-focusable.ts")).toBe(true);
	});
});

// #1259: CI runs `*.throttled.svelte.test.ts` in their own job with one worker; the land gate ran them beside the
// other selected files, and sharing the cores turned the 150x CommandPalette spec into a 759 s timeout.
describe("componentRuns", () => {
	const comp = [
		"packages/ui/src/lib/components/Dialog/Dialog.svelte.test.ts",
		"packages/ui/src/lib/components/CommandPalette/CommandPalette.throttled.svelte.test.ts",
	];

	it("runs the throttled specs after the others, alone, with one worker", () => {
		const runs = componentRuns(comp, [], false, "linux");
		expect(runs).toEqual([
			["--project", "browser", "src/lib/components/Dialog/Dialog.svelte.test.ts"],
			[
				"--project",
				"browser",
				"--maxWorkers=1",
				"src/lib/components/CommandPalette/CommandPalette.throttled.svelte.test.ts",
			],
		]);
	});

	it("a shared change runs every file: the parallel run excludes the throttled ones", () => {
		expect(componentRuns(comp, [], true, "linux")).toEqual([
			["--project", "browser", "--exclude", "**/*.throttled.svelte.test.ts"],
			["--project", "browser", "--maxWorkers=1", "throttled"],
		]);
	});

	it("keeps ssr tests in the first run and adds no throttled run without one", () => {
		const ssr = ["packages/ui/src/lib/forms/Turnstile.ssr.test.ts"];
		expect(componentRuns([comp[0]], ssr, false, "linux")).toEqual([
			[
				"--project",
				"browser",
				"--project",
				"ssr",
				"src/lib/components/Dialog/Dialog.svelte.test.ts",
				"src/lib/forms/Turnstile.ssr.test.ts",
			],
		]);
	});
});

// #1263: on Windows CDP CPU throttling is far stronger than its rate (150x CommandPalette > 240 s alone, ~19 s on
// the reference Mac); the land gate leaves the throttled specs to CI's throttled job there.
describe("componentRuns on win32", () => {
	const comp = [
		"packages/ui/src/lib/components/Dialog/Dialog.svelte.test.ts",
		"packages/ui/src/lib/components/CommandPalette/CommandPalette.throttled.svelte.test.ts",
	];

	it("drops the throttled run, keeps the others", () => {
		expect(componentRuns(comp, [], false, "win32")).toEqual([
			["--project", "browser", "src/lib/components/Dialog/Dialog.svelte.test.ts"],
		]);
		expect(componentRuns(comp, [], true, "win32")).toEqual([
			["--project", "browser", "--exclude", "**/*.throttled.svelte.test.ts"],
		]);
		expect(componentRuns(comp, [], false, "linux")).toHaveLength(2);
	});
});

// #1263: the vrt project excludes every file on a platform without baselines (vite.config.ts), so the land gate's
// `vitest run --project vrt <file>` exited 1 with "No test files found" on Windows for any component with screenshots.
describe("vrtRun", () => {
	const vrt = ["packages/ui/src/lib/components/ToggleGroup/SegmentedControl.vrt.test.ts"];

	it("lists the selected screenshot files on darwin and linux", () => {
		expect(vrtRun(vrt, false, "darwin")).toEqual([
			"--project",
			"vrt",
			"src/lib/components/ToggleGroup/SegmentedControl.vrt.test.ts",
		]);
		expect(vrtRun(vrt, true, "linux")).toEqual(["--project", "vrt"]);
	});

	it("is no run where there are no baselines, nor without a selected file", () => {
		expect(vrtRun(vrt, false, "win32")).toBeNull();
		expect(vrtRun([], false, "darwin")).toBeNull();
	});
});
