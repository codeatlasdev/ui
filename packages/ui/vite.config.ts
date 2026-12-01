import { existsSync, globSync, readFileSync, realpathSync } from "node:fs";
import { availableParallelism, loadavg } from "node:os";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { playwright } from "@vitest/browser-playwright";
import { type Plugin, searchForWorkspaceRoot } from "vite";
import { defaultExclude, defineConfig } from "vitest/config";
import { cpuCap } from "../../scripts/cpu-cap.ts";
import TimingReporter from "./tests/timing-reporter.ts";

// The self-hosted typefaces of the screenshot setup (tests/setup.vrt.ts). A package manager that links
// `node_modules` into a store outside the workspace (bun's global cache) puts their .woff2 files outside
// the directories Vite serves, and every screenshot test then fails with a NetworkError: allow them.
const fontDirs = ["inter", "jetbrains-mono"].flatMap((name) => {
	try {
		return [
			realpathSync(
				fileURLToPath(new URL(`./node_modules/@fontsource-variable/${name}`, import.meta.url))
			),
		];
	} catch {
		return [];
	}
});

/** Build-time and server-side peers: never imported by a component a browser test renders. */
export const NODE_ONLY_PEERS = [
	"svelte",
	"@sveltejs/kit",
	"astro",
	"typescript",
	"@resvg/resvg-js",
	"png-to-ico",
];

/** Dependencies and browser-side peers of the package that are installed here (#959). */
function browserDeps(): string[] {
	const here = fileURLToPath(new URL(".", import.meta.url));
	const pkg = JSON.parse(readFileSync(`${here}package.json`, "utf8")) as Record<
		string,
		Record<string, string>
	>;
	const deps = [
		...Object.keys(pkg.dependencies ?? {}),
		...Object.keys(pkg.peerDependencies ?? {}),
	].filter(
		(d) => !NODE_ONLY_PEERS.includes(d) && existsSync(`${here}node_modules/${d}/package.json`)
	);
	// Vite pre-bundles each imported subpath as its own entry (`echarts/core`), so list them too (#1007).
	const subpaths = new Set<string>();
	for (const file of globSync("src/lib/**/*.{ts,svelte}", { cwd: here, withFileTypes: true })
		.filter((d) => d.isFile())
		.map((d) => relative(here, join(d.parentPath, d.name)))) {
		if (/\.test\.(ts|svelte)$/.test(file)) continue;
		for (const m of readFileSync(`${here}${file}`, "utf8").matchAll(
			/from\s+["']([^"'.][^"']*)["']/g
		))
			if (deps.some((d) => m[1].startsWith(`${d}/`))) subpaths.add(m[1]);
	}
	// Packages only the browser tests import (devDependencies: @deck.gl/layers) are discovered
	// mid-run otherwise, and the reload breaks every open page (#1030). Test runner and Svelte excluded.
	const dev = Object.keys(pkg.devDependencies ?? {});
	const runner =
		/^(vitest|@vitest\/|vitest-browser-|svelte$|svelte\/|@sveltejs\/|playwright|@playwright\/)/;
	const tested = new Set<string>();
	// Vitest leaves directories named after test files (__traces__/X.svelte.test.ts/): files only.
	for (const file of globSync("src/lib/**/*.{svelte.test.ts,test.svelte}", {
		cwd: here,
		withFileTypes: true,
	})
		.filter((d) => d.isFile())
		.map((d) => relative(here, join(d.parentPath, d.name))))
		for (const m of readFileSync(`${here}${file}`, "utf8").matchAll(
			/from\s+["']([^"'.][^"']*)["']/g
		)) {
			const name = m[1].startsWith("@")
				? m[1].split("/").slice(0, 2).join("/")
				: m[1].split("/")[0];
			if (dev.includes(name) && !runner.test(m[1]) && !m[1].includes("?")) tested.add(m[1]);
		}
	return [...new Set([...deps, ...subpaths, ...tested])];
}

/**
 * `virtual:ca-manifest`: the components the manifest lists (name, entry, source, rest target, required props), built when a test
 * imports it. The rest-props contract test enumerates from it, so a component added to an entry is covered with
 * no edit to the test (#1066). Built on demand: no other run pays for the manifest.
 */
const manifestId = "virtual:ca-manifest";
function manifestModule(): Plugin {
	return {
		name: "ca-manifest",
		resolveId: (id) => (id === manifestId ? `\0${manifestId}` : undefined),
		async load(id) {
			if (id !== `\0${manifestId}`) return undefined;
			const { buildManifest } = await import("./scripts/build-manifest.ts");
			const list = buildManifest().components.map((c) => ({
				name: c.name,
				import: c.import,
				source: c.source,
				rest: c.rest ?? null,
				// What a render needs: the required props (no default, not optional) and which of them are snippets.
				required: c.props
					.filter((p) => !p.optional && p.default === undefined)
					.map((p) => ({ name: p.name, type: p.type })),
				snippets: c.snippets.filter((p) => !p.optional).map((p) => p.name),
			}));
			return `export default ${JSON.stringify(list)};`;
		},
	};
}

const browserPattern = "src/**/*.svelte.test.ts";
const vrtPattern = "src/**/*.vrt.test.ts";
// Frame-time benchmarks: a run of its own (`bun run test:bench`, part of the release checklist), never in the
// component run, because a frame budget measured on a loaded machine is noise. They skip themselves above half a core of load.
const benchPattern = "src/**/*.bench.test.ts";
const ssrPattern = "src/**/*.ssr.test.ts";
// Factory, not a shared object: Vitest mutates `instances` (it writes the project name into
// each entry), so sharing one array between projects mislabels and cross-wires them.
// Every browser carries the run id from scripts/test-run.ts, so an interrupted run can be cleaned
// up without touching other projects' Playwright browsers.
const runTag = process.env.CA_TEST_RUN ? [`--ca-test-run=${process.env.CA_TEST_RUN}`] : [];
// `channel` "chromium" = full Chrome for Testing (needed for VRT pixels, which are generated with
// it); behavior tests run on the lighter headless shell (same Blink engine, faster to start).
const browserBase = (channel?: "chromium") => ({
	enabled: true,
	headless: true,
	// en-US whatever the host language: counts and dates are formatted with the browser locale, and a pt-BR host
	// printed `1.000 results` where the tests read `1,000 results` (#1250).
	provider: playwright({
		launchOptions: { ...(channel ? { channel } : {}), args: runTag },
		contextOptions: { locale: "en-US" },
	}),
	instances: [{ browser: "chromium" as const, viewport: { width: 1280, height: 720 } }],
	locators: { errorFormat: "aria" as const },
	trace: "retain-on-failure" as const,
});

const browserWarmup = [
	"./tests/setup.browser.ts",
	"./tests/setup.vrt.ts",
	"./tests/a11y.ts",
	"./src/lib/testing/index.ts",
	"./src/lib/styles/global.css",
];

export default defineConfig({
	plugins: [svelte(), manifestModule()],
	server: {
		fs: { allow: [searchForWorkspaceRoot(process.cwd()), ...fontDirs] },
		// Every browser page imports these first, all pages at once, against a server that has transformed
		// nothing yet. Under load that first burst took 1.5 to 7 s and sometimes failed the import ("Failed
		// to fetch dynamically imported module", #640): transform them when the server starts instead.
		// tests/vitest-warmup.test.ts fails when a setup file is missing here.
		warmup: { clientFiles: browserWarmup },
	},
	// Pre-bundle every package a browser test can reach. One Vite discovers mid-run is re-optimised and the page
	// reloads, which fails every import in flight: 213 to 1513 component tests in one land gate (#959; axe-core
	// in checkA11y before it, #740). Derived from package.json, so a new dependency cannot bring the reload back;
	// a peer that is not installed here cannot be reached by a test and is left out (Vite fails on it).
	optimizeDeps: { include: browserDeps() },
	test: {
		// `expect.poll` and `expect.element` wait 1 s by default. A scroll, a transition end or a focus return that takes
		// 150 ms on an idle machine passed a second in full runs at load 10 to 16 on 16 cores, a different handful of
		// tests each run (#1560). A passing condition still returns at its first true poll.
		expect: { requireAssertions: true, poll: { timeout: 5_000 } },
		// Locally: the tooling's worker cap (scripts/cpu-cap.ts; each worker is a browser tab in one Chromium). CI keeps the default.
		maxWorkers: process.env.CI ? undefined : cpuCap(),
		reporters: process.env.CI
			? ["default", "github-actions", ["html", { singleFile: true }], new TimingReporter()]
			: ["default", new TimingReporter()],
		projects: [
			{
				// SvelteKit-only modules used by kit/*.svelte (`$app/navigation`, `$app/state`); tests override it with vi.mock.
				resolve: {
					alias: [
						// Site demos import the package by name: render them against the source, not a stale dist.
						// A RegExp `find`: an object-form key is matched literally, and a bare string would also catch subpaths.
						{
							find: /^@codeatlasdev\/ui$/,
							replacement: fileURLToPath(new URL("./src/lib/index.ts", import.meta.url)),
						},
						{
							find: "$app/navigation",
							replacement: fileURLToPath(
								new URL("./tests/app-navigation.stub.ts", import.meta.url)
							),
						},
						{
							find: "$app/state",
							replacement: fileURLToPath(new URL("./tests/app-state.stub.ts", import.meta.url)),
						},
					],
				},
				test: {
					name: "browser",
					include: [browserPattern],
					setupFiles: ["./tests/setup.browser.ts"],
					browser: browserBase(),
				},
			},
			{
				test: {
					name: "bench",
					include: [benchPattern],
					setupFiles: ["./tests/setup.browser.ts"],
					// Load per core at the start of the run: `import.meta.env.CA_BENCH_LOAD` in the test.
					env: { CA_BENCH_LOAD: String(loadavg()[0] / availableParallelism()) },
					browser: browserBase("chromium"),
				},
			},
			{
				// Server render through `svelte/server` in Node: proves nothing leaks between requests.
				test: {
					name: "ssr",
					environment: "node",
					include: [ssrPattern],
				},
			},
			{
				test: {
					name: "vrt",
					include: [vrtPattern],
					// Baselines are rendered natively and carry the platform in their name
					// (`Name-dark-glass-chromium-darwin.png`), so a platform is only ever compared with its own.
					// An empty `include` would fall back to Vitest's defaults, so exclude everything on a
					// platform without baselines instead.
					exclude: ["darwin", "linux"].includes(process.platform) ? defaultExclude : ["**/*"],
					setupFiles: ["./tests/setup.browser.ts", "./tests/setup.vrt.ts"],
					browser: {
						...browserBase("chromium"),
						expect: {
							toMatchScreenshot: {
								comparatorName: "pixelmatch",
								comparatorOptions: { threshold: 0.2, allowedMismatchedPixelRatio: 0.005 },
							},
						},
					},
				},
			},
		],
	},
});
