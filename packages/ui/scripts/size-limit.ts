// Bundle-size budget for the built package (dist/). Run after `bun run build:pkg`.
//   bun scripts/size-limit.ts            check against size-limit.json (exit 1 over budget)
//   bun scripts/size-limit.ts --update   re-measure and lower limits that have room (ratchet)
//   bun scripts/size-limit.ts --init     write limits as measured +5% (first run)
//
// Each entry is bundled the way a consumer's bundler would: esbuild, ESM, minified, tree-shaken,
// with the Svelte runtime and @floating-ui included (that is what ships). The metric is gzip bytes.
// The ratchet only moves down: --update never raises a limit, raise one by hand in a PR that explains why.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { kb } from "./size-format.ts";
import { dist, type Entry, foreignStrings, measure } from "./size-lib.js";

const root = join(import.meta.dir, "..");
const limitsFile = join(root, "size-limit.json");
const HEADROOM = 1.05;

// Divider has no package dependencies, so "Divider only" is the Svelte client runtime plus ~250 B
// of ours: the floor any Svelte component costs. "Button only" minus that floor is what the
// package adds (Spinner, its own i18n groups, clsx). Since #1066 Divider forwards attributes
// (`{...rest}`), so the floor includes Svelte's attribute-spread runtime (17,998 -> 21,157 B gzip),
// which every component that forwards attributes (Button, Card, TextField...) already pays.
const ENTRIES: Entry[] = [
	{
		name: "floor: Divider only",
		js: `export { Divider } from "./index.js";`,
	},
	{ name: "root: Button only", js: `export { Button } from "./index.js";` },
	{ name: "root: AppShellLayout", js: `export { AppShellLayout } from "./index.js";` },
	{ name: "./seo", js: `export * from "./seo/index.js";`, requires: "seo/index.js" },
	{
		name: "./map",
		js: `export * from "./map/index.js";`,
		requires: "map/index.js",
		external: ["maplibre-gl", "mapbox-gl", "@deck.gl/core", "@deck.gl/mapbox", "@deck.gl/maplibre"],
	},
	{
		name: "./map/interact",
		js: `export * from "./map/interact/index.js";`,
		requires: "map/interact/index.js",
		external: ["@deck.gl/layers"],
	},
	{
		name: "./map/layers",
		js: `export * from "./map/layers/index.js";`,
		requires: "map/layers/index.js",
		external: ["h3-js", "@deck.gl/layers", "@deck.gl/aggregation-layers"],
	},
	{
		name: "./sound",
		js: `export * from "./sound/index.js";`,
		requires: "sound/index.js",
	},
	// The spec budget (4 KB) is for our own bytes: the engine, profiles, `use:sound` and the toggle,
	// without the Svelte runtime and icon every Svelte entry above also pays for.
	{
		name: "./sound (own code, Svelte external)",
		js: `export * from "./sound/index.js";`,
		requires: "sound/index.js",
		external: ["svelte", "svelte/*", "@lucide/svelte", "@lucide/svelte/*"],
	},
	// Video, captions, screen capture and preview: a subpath of its own, a page that shows no video pays nothing.
	{ name: "./media", js: `export * from "./media/index.js";`, requires: "media/index.js" },
	// Store blocks (ProductCard, QtyStepper, PriceTiers, CartSummary, FreeShippingBar) and the QR encoder with
	// its component: each a subpath of its own, a page without a shop or a code pays nothing.
	{ name: "./commerce", js: `export * from "./commerce/index.js";`, requires: "commerce/index.js" },
	{ name: "./qr", js: `export * from "./qr/index.js";`, requires: "qr/index.js" },
	// Plain TypeScript, no Svelte: the PDF page plan (jspdf and html-to-image are optional peers, loaded on use)
	// and the ZPL raster label.
	{ name: "./pdf", js: `export * from "./pdf/index.js";`, requires: "pdf/index.js" },
	{ name: "./print", js: `export * from "./print/index.js";`, requires: "print/index.js" },
	// Stories, the consent screen and problem reports: each a subpath of its own, a page that uses none pays nothing.
	{ name: "./social", js: `export * from "./social/index.js";`, requires: "social/index.js" },
	{ name: "./consent", js: `export * from "./consent/index.js";`, requires: "consent/index.js" },
	{ name: "./feedback", js: `export * from "./feedback/index.js";`, requires: "feedback/index.js" },
	// Voice and video room primitives (StageGrid, StageTile, CallControls): a subpath of its own.
	{ name: "./room", js: `export * from "./room/index.js";`, requires: "room/index.js" },
	// Native window chrome (TitleRow, CaptionButtons, AppMenu): a desktop shell imports it alone.
	{ name: "./window", js: `export * from "./window/index.js";`, requires: "window/index.js" },
	// Lazy decorative WebGL scene host: the perf and visibility stores plus one component.
	{ name: "./scene", js: `export * from "./scene/index.js";`, requires: "scene/index.js" },
	// WebMCP tool registry: plain TypeScript, no Svelte.
	{ name: "./agent", js: `export * from "./agent/index.js";`, requires: "agent/index.js" },
	// Commerce feeds, social cards, answer-engine files and consent/analytics: no Svelte, a server imports each alone.
	{ name: "./seo/feeds", js: `export * from "./seo/feeds.js";`, requires: "seo/feeds.js" },
	{ name: "./seo/og", js: `export * from "./seo/og-satori.js";`, requires: "seo/og-satori.js" },
	{ name: "./seo/aeo", js: `export * from "./seo/aeo.js";`, requires: "seo/aeo.js" },
	{
		name: "./analytics",
		js: `export * from "./analytics/index.js";`,
		requires: "analytics/index.js",
	},
	// The brand as data: pure functions, no Svelte, a Vite config imports it alone.
	{ name: "./brand", js: `export * from "./brand-model.js";`, requires: "brand-model.js" },
	// Zero-JS marketing blocks and their optional DOM helpers: plain TypeScript, no Svelte; an Astro page imports it alone.
	{ name: "./static", js: `export * from "./static/index.js";`, requires: "static/index.js" },
	{
		name: "./static/sections",
		js: `export * from "./static/sections.js";`,
		requires: "static/sections.js",
	},
	// AppShellLayout's sidebar layout (`navigation={SidebarNav}`): its own entry so the rail never pays for it.
	{
		name: "./shell/sidebar",
		js: `export * from "./shell/sidebar.js";`,
		requires: "shell/sidebar.js",
	},
	{
		name: "./static/carousel",
		js: `export * from "./static/carousel.js";`,
		requires: "static/carousel.js",
	},
	// Platform and install detection, in-app browsers, install rules: no Svelte, a server or a worker imports it alone.
	{ name: "./pwa", js: `export * from "./pwa/index.js";`, requires: "pwa/index.js" },
	// Opt-in motion: reveal, stagger, fadeIn, the sliding markers, liveFlash, AnimatedNumber and celebrate
	// (its confetti engine is a dynamic import: a separate chunk in a consumer's build, counted here).
	{
		name: "./motion",
		js: `export * from "./motion/index.js";`,
		requires: "motion/index.js",
	},
	{
		name: "./motion (own code, Svelte external)",
		js: `export * from "./motion/index.js";`,
		requires: "motion/index.js",
		external: ["svelte", "svelte/*", "@lucide/svelte", "@lucide/svelte/*"],
	},
	// EventCalendar: month, week, day and agenda views, drag to move and resize, over the dnd primitive.
	{ name: "./calendar", js: `export * from "./calendar/index.js";`, requires: "calendar/index.js" },
	// Content blocks: schema, editor over SortableList, page renderer, PDF writer, version diff and drafts.
	{ name: "./content", js: `export * from "./content/index.js";`, requires: "content/index.js" },
	// Rich text editor and email builder; the Lexical engine is an optional peer the app loads, never bundled here.
	{
		name: "./editor",
		js: `export * from "./editor/index.js";`,
		requires: "editor/index.js",
		external: ["lexical", "@lexical/rich-text", "@lexical/history"],
	},
	// Canvas: camera and input math, R-tree, history, routing, JSON Canvas, and the Canvas, Controls, Minimap primitives.
	{ name: "./canvas", js: `export * from "./canvas/index.js";`, requires: "canvas/index.js" },
	// The ADR budget (28 kB) is for our own bytes: the Svelte runtime and icons every Svelte entry pays are external here.
	{
		name: "./canvas (own code, Svelte external)",
		js: `export * from "./canvas/index.js";`,
		requires: "canvas/index.js",
		external: ["svelte", "svelte/*", "@lucide/svelte", "@lucide/svelte/*"],
	},
	// FlowEditor kit: palette rail, typed ports, list view, auto-layout hook (the canvas itself is a separate entry).
	{
		name: "./canvas/flow",
		js: `export * from "./canvas/flow/index.js";`,
		requires: "canvas/flow/index.js",
	},
	// The ADR budget (14 kB) is the kit's own bytes: not the canvas under it, the Svelte runtime, nor the Sheet, Tooltip, Button
	// and toggle every Svelte app already pays for.
	{
		name: "./canvas/flow (own code only)",
		js: `export * from "./canvas/flow/index.js";`,
		requires: "canvas/flow/index.js",
		own: "canvas/flow",
	},
	// Layout engines: dagre and elk are the app's optional peers, loaded through the app's own import.
	{
		name: "./canvas/layout",
		js: `export * from "./canvas/layout/index.js";`,
		requires: "canvas/layout/index.js",
	},
	// SVG and PNG export: plain TypeScript (the PNG half uses the browser's canvas), loaded on demand.
	{
		name: "./canvas/export",
		js: `export * from "./canvas/export.js";`,
		requires: "canvas/export.js",
	},
	// Whiteboard: Canvas2D layer, tools, text editing, color and size, export buttons. The ADR budget (18 kB) is its own bytes.
	{
		name: "./canvas/board",
		js: `export * from "./canvas/board/index.js";`,
		requires: "canvas/board/index.js",
	},
	{
		name: "./canvas/board (own code only)",
		js: `export * from "./canvas/board/index.js";`,
		requires: "canvas/board/index.js",
		own: "canvas/board",
	},
	// Shared boards: record mapping, undo and presence over Yjs, which is the app's optional peer. The ADR budget (6 kB) is own bytes.
	{
		name: "./canvas/yjs",
		js: `export * from "./canvas/yjs/index.js";`,
		requires: "canvas/yjs/index.js",
		external: ["yjs"],
	},
	{
		name: "./canvas/yjs (own code only)",
		js: `export * from "./canvas/yjs/index.js";`,
		requires: "canvas/yjs/index.js",
		own: "canvas/yjs",
	},
	// Persisted state, per-tree stores, Debounced/Throttled and instant reopen: Svelte runes, no component.
	{ name: "./state", js: `export * from "./state/index.js";`, requires: "state/index.js" },
	{
		name: "./state (own code, Svelte external)",
		js: `export * from "./state/index.js";`,
		requires: "state/index.js",
		external: ["svelte", "svelte/*"],
	},
	// One async load as state (`createResource`): Svelte runes, no component.
	{
		name: "./resource (own code, Svelte external)",
		js: `export * from "./resource/index.js";`,
		requires: "resource/index.js",
		external: ["svelte", "svelte/*"],
	},
	// The page half: UpdateNotice, ConnectionStatus, SendState, the release watcher, the outbox and the event stream.
	{ name: "./offline", js: `export * from "./offline/index.js";`, requires: "offline/index.js" },
	// The service worker half: no Svelte and no package import, so a worker bundle loads it alone.
	{
		name: "./offline/worker",
		js: `export * from "./offline/worker.js";`,
		requires: "offline/worker.js",
	},
	// Self-contained (no Svelte, no package imports): a Playwright runner imports it alone.
	{
		name: "./testing/detectors",
		js: `export * from "./testing/detectors.js";`,
		requires: "testing/detectors.js",
	},
	// The page half of the detectors (standards and components): imports ./detectors types and ./layout-audit only.
	{
		name: "./testing/detectors/page",
		js: `export * from "./testing/detectors/page.js";`,
		requires: "testing/detectors/page.js",
	},
	// The registry of interface rules (data and two functions, no Svelte, no package imports).
	{ name: "./rules", js: `export * from "./rules/index.js";`, requires: "rules/index.js" },
	// Self-contained too (verdict, calibrated detectors, slow API, reload check; imports only ./detectors).
	// No Node builtin: a browser bundle imports it (tests/audit-browser-safe.test.ts).
	{
		name: "./testing/audit",
		js: `export * from "./testing/audit.js";`,
		requires: "testing/audit.js",
	},
	// defineAudit: the Node harness. The Node builtins are the runner's, not bytes shipped.
	{
		name: "./testing/audit/node",
		js: `export * from "./testing/audit-node.js";`,
		requires: "testing/audit-node.js",
		external: ["node:fs", "node:path"],
	},
	// The dev audit client (#1584): served by the dev server only, never part of a build. Measured so a change to what it
	// pulls in (the detectors, the rules registry) is seen.
	{
		name: "dev audit client (dev server only)",
		js: `export * from "./dev/audit-client.js";`,
		requires: "dev/audit-client.js",
	},
	// Pure bigint arithmetic, no Svelte: a server or a worker imports it alone.
	{ name: "./utils/money", js: `export * from "./utils/money.js";`, requires: "utils/money.js" },
	// Intl formatters with pt-BR / America/Sao_Paulo defaults, no Svelte: a server imports them alone.
	{ name: "./utils/format", js: `export * from "./utils/format.js";`, requires: "utils/format.js" },
	{ name: "styles/core.css", css: "styles/core.css" },
	{ name: "styles/global.css", css: "styles/global.css" },
	// Opt-in 10-foot scale (data-ca-scale="tv"): not in core.css, whose budget is spent.
	{ name: "styles/tv.css", css: "styles/tv.css" },
];

/** Importing `Button` must not drag in other components, stores or the theme engine. */
// announce: Button announces when `loading` ends (screen readers). sound-bus: the no-op hook behind
// the `sound` prop (a listener variable and one function; the engine lives in ./sound).
const BUTTON_ALLOWED =
	/^dist\/(index\.js|components\/(Button|Spinner)\/|i18n\/|utils\/(announce|sound-bus)\.js$)/;

if (!existsSync(join(dist, "index.js"))) {
	console.error("dist/ not found: run `bun run build:pkg` first");
	process.exit(1);
}

const mode = process.argv.includes("--init")
	? "init"
	: process.argv.includes("--update")
		? "update"
		: "check";
const limits: Record<string, number> = existsSync(limitsFile)
	? JSON.parse(readFileSync(limitsFile, "utf8"))
	: {};
const next: Record<string, number> = { ...limits };
let failed = 0;

/**
 * Inline scripts ship as text inside every HTML page, ahead of the first paint, so their cost is paid
 * on the critical path of every navigation: raw bytes of the real emitted script, gzip as the metric.
 */
const INLINE = [
	{
		name: "inline: theme init script (default theme)",
		requires: "integrations/head/theme-script.js",
		script: (mod: { themeScript(): string }) => mod.themeScript(),
	},
];

for (const e of INLINE) {
	if (!existsSync(join(dist, e.requires))) {
		console.log(`skip   $e.name(not built)`);
		continue;
	}
	const size = gzipSync(e.script(await import(join(dist, e.requires))), { level: 9 }).length;
	const limit = limits[e.name];
	if (limit === undefined && mode === "check") {
		console.error(`FAIL   ${e.name}: no limit recorded; run \`bun run size:update\``);
		failed++;
		continue;
	}
	const target = Math.ceil(size * HEADROOM);
	if (mode === "init" || limit === undefined) next[e.name] = target;
	else if (mode === "update") next[e.name] = Math.min(limit, target);
	const shown = next[e.name] ?? limit ?? target;
	const over = size > shown;
	if (over) failed++;
	console.log(`${over ? "FAIL  " : "ok    "} ${e.name}: ${size} B gzip (limit ${shown} B)`);
}

for (const e of ENTRIES) {
	if (e.requires && !existsSync(join(dist, e.requires))) {
		console.log(`skip   ${e.name} (not built)`);
		continue;
	}
	const { gzip: size, modules, code } = await measure(e);
	if (e.name === "root: Button only") {
		const leaked = modules.filter((m) => !BUTTON_ALLOWED.test(m));
		if (leaked.length) {
			console.error(
				`FAIL   ${e.name}: tree-shaking leak, unexpected modules:\n  ${leaked.join("\n  ")}`
			);
			failed++;
		}
		// i18n/ is allowed above, so a stray group import is only visible in the text: Button must
		// carry its own strings (and Spinner's), not those of other components.
		const foreign = foreignStrings(code);
		if (foreign.length) {
			console.error(
				`FAIL   ${e.name}: i18n leak, strings of other components' groups in the bundle:\n  ${foreign.join("\n  ")}\n  Import only the groups a component reads (useMessages(group)); see AGENTS.md > Language (i18n).`
			);
			failed++;
		}
	}
	const limit = limits[e.name];
	const target = Math.ceil(size * HEADROOM);
	if (mode === "init" || limit === undefined) {
		if (mode === "check") {
			console.error(`FAIL   ${e.name}: no limit recorded; run \`bun run size:update\``);
			failed++;
			continue;
		}
		next[e.name] = target;
	} else if (mode === "update") {
		next[e.name] = Math.min(limit, target);
	}
	const shown = next[e.name] ?? limit;
	const over = size > shown;
	if (over) failed++;
	console.log(`${over ? "FAIL  " : "ok    "} ${e.name}: ${kb(size)} gzip (limit ${kb(shown)})`);
}

if (mode !== "check") writeFileSync(limitsFile, `${JSON.stringify(next, null, "\t")}\n`);
if (failed) {
	console.error(`\n${failed} entr${failed === 1 ? "y" : "ies"} over budget`);
	process.exit(1);
}
