/**
 * What the size budget measures: one entry per thing a consumer imports on its own. The Svelte runtime is external
 * everywhere but in `RUNTIME`, so a limit is bytes this package decides (#2149). An optional peer (maplibre, lexical,
 * yjs) is external too: the app installs it.
 */
import { CRAFT_DETECTORS } from "../src/lib/testing/detectors/craft-defaults.ts";
import { CHAT_ENTRIES, peers } from "./size-chat.ts";
import { LAZY_CHUNKS, withLazy } from "./size-lazy.ts";
import { type Entry, subpath } from "./size-lib.js";
import { STATIC_ENTRIES } from "./size-static.ts";

const root = (name: string): Entry => ({
	name: `root: ${name} only`,
	js: `export { ${name} } from "./index.js";`,
});
/** The code of one kit alone, without the canvas and the components under it: the budgets of ADR 0002, section 11. */
const kit = (name: string, dir: string): Entry => ({
	...subpath(`${name} (own code only)`, `${dir}/index.js`),
	own: dir,
});

/** The chunk of `data-ca-audit-ignore`. */
const IGNORE = ["*/ignore.js"];
/** `installSelector`: the page code that names elements, loaded by a run of the craft or opt-in detectors. */
const SELECTOR = ["*/selector.js"];

/** Divider is ~350 B of ours: with Svelte bundled it is the floor any component costs. A Svelte bump moves only this. */
export const RUNTIME: Entry = {
	name: "svelte runtime (Divider)",
	js: `export { Divider } from "./index.js";`,
	svelte: "bundled",
	// A consumer's build splits them: bundled in here they would count the runtime they use (see `size-lazy.ts`).
	external: LAZY_CHUNKS,
};

const EAGER: Entry[] = [
	RUNTIME,
	root("Button"),
	root("AppShellLayout"),
	// AppShellLayout's sidebar layout (`navigation={SidebarNav}`): its own entry so the rail never pays for it.
	subpath("./shell/sidebar", "shell/sidebar.js"),
	// Svelte features, each a subpath of its own: a page that uses none pays nothing.
	subpath("./calendar", "calendar/index.js"),
	...CHAT_ENTRIES,
	subpath("./commerce", "commerce/index.js"),
	subpath("./consent", "consent/index.js"),
	subpath("./content", "content/index.js"),
	// What burns the annotations into the picture loads when a person saves it.
	peers("./feedback", "feedback/index.js", ["*/annotate-paint.js"]),
	subpath("feedback: annotated picture", "feedback/annotate-paint.js"),
	subpath("./media", "media/index.js"),
	subpath("./media/extras", "media/extras/index.js"),
	// Its confetti engine is a dynamic import: a separate chunk in a consumer's build, counted here.
	subpath("./motion", "motion/index.js"),
	peers("./offline", "offline/index.js", ["./auto-apply.svelte.js", "./RequiredUpdate.svelte"]),
	subpath("offline: autoApply", "offline/auto-apply.svelte.js"),
	{
		name: "offline: required update",
		js: 'export { default } from "./offline/RequiredUpdate.svelte";',
		requires: "offline/RequiredUpdate.svelte",
	},
	subpath("./qr", "qr/index.js"),
	subpath("./resource", "resource/index.js"),
	subpath("./resource/refresh", "resource/refresh.svelte.js"),
	subpath("./room", "room/index.js"),
	subpath("./scene", "scene/index.js"),
	subpath("./seo", "seo/index.js"),
	subpath("./social", "social/index.js"),
	subpath("./sound", "sound/index.js"),
	subpath("./state", "state/index.js"),
	subpath("./window", "window/index.js"),
	peers("./editor", "editor/index.js", ["lexical", "@lexical/rich-text", "@lexical/history"]),
	peers("./map", "map/index.js", [
		"maplibre-gl",
		"mapbox-gl",
		"@deck.gl/core",
		"@deck.gl/mapbox",
		"@deck.gl/maplibre",
	]),
	peers("./map/interact", "map/interact/index.js", ["@deck.gl/layers"]),
	peers("./map/layers", "map/layers/index.js", [
		"h3-js",
		"@deck.gl/layers",
		"@deck.gl/aggregation-layers",
	]),
	peers("./map/points", "map/points/index.js", ["@deck.gl/layers"]),
	subpath("./canvas", "canvas/index.js"),
	subpath("./canvas/board", "canvas/board/index.js"),
	kit("./canvas/board", "canvas/board"),
	subpath("./canvas/export", "canvas/export.js"),
	subpath("./canvas/flow", "canvas/flow/index.js"),
	kit("./canvas/flow", "canvas/flow"),
	subpath("./canvas/layout", "canvas/layout/index.js"),
	peers("./canvas/yjs", "canvas/yjs/index.js", ["yjs"]),
	kit("./canvas/yjs", "canvas/yjs"),
	// No Svelte at all: a server, a worker, a build or a test runner imports each alone.
	subpath("./agent", "agent/index.js"),
	subpath("./analytics", "analytics/index.js"),
	subpath("./brand", "brand-model.js"),
	subpath("./offline/worker", "offline/worker.js"),
	subpath("./offline/worker-data", "offline/worker-data.js"),
	subpath("./pdf", "pdf/index.js"),
	subpath("./print", "print/index.js"),
	subpath("./pwa", "pwa/index.js"),
	subpath("./rules", "rules/index.js"),
	subpath("./rules/source", "rules/source.js"),
	subpath("./seo/aeo", "seo/aeo.js"),
	subpath("./seo/feeds", "seo/feeds.js"),
	subpath("./seo/og", "seo/og-satori.js"),
	...STATIC_ENTRIES,
	subpath("./testing/audit", "testing/audit.js"),
	peers("./testing/audit/node", "testing/audit-node.js", ["node:fs", "node:path"]),
	subpath("./testing/audit/runtime", "testing/audit-runtime.js"),
	// Each loads `ignore.js` only when it has a finding (#2191): counted once, on its own.
	peers("./testing/detectors", "testing/detectors.js", ["*/focus-after-tap.js", ...IGNORE]),
	peers("./testing/detectors/craft", "testing/detectors/craft.js", [
		...CRAFT_DETECTORS.map((name) => `*/${name}.js`),
		...IGNORE,
		...SELECTOR,
	]),
	...CRAFT_DETECTORS.map((name) => subpath(`detectors: ${name}`, `testing/detectors/${name}.js`)),
	peers("detectors: focus-after-tap", "testing/detectors/focus-after-tap.js", ["*/tap-guard.js"]),
	subpath("detectors: tap-guard", "testing/detectors/tap-guard.js"),
	peers("./testing/detectors/opt-in", "testing/detectors/opt-in.js", [
		"*/overlapping.js",
		"*/calm-colour.js",
		"*/interaction-shift.js",
		"*/motion.js",
		...IGNORE,
		...SELECTOR,
	]),
	subpath("detectors: selector", "testing/detectors/selector.js"),
	subpath("detectors: overlapping", "testing/detectors/overlapping.js"),
	subpath("detectors: calm-colour", "testing/detectors/calm-colour.js"),
	subpath("detectors: motion", "testing/detectors/motion.js"),
	subpath("detectors: interaction-shift", "testing/detectors/interaction-shift.js"),
	peers("./testing/detectors/page", "testing/detectors/page.js", IGNORE),
	subpath("detectors: data-ca-audit-ignore", "testing/detectors/ignore.js"),
	subpath("./utils/format", "utils/format.js"),
	subpath("./utils/money", "utils/money.js"),
	// Never built into an app: measured so what it pulls in (detectors, rules) is seen (#1584).
	// Its lazy chunks are counted by their own entries: the craft detectors above, emptiness in `./testing`.
	peers("dev audit client (dev server only)", "dev/audit-client.js", [
		"*/detectors/craft.js",
		"*/detectors/emptiness.js",
		"*/focus-after-tap.js",
		...IGNORE,
	]),
	{ name: "styles/core.css", css: "styles/core.css" },
	{ name: "styles/global.css", css: "styles/global.css" },
	{ name: "styles/tv.css", css: "styles/tv.css" },
	{ name: "styles/transparency.css", css: "styles/transparency.css" },
];

export const ENTRIES: Entry[] = withLazy(EAGER);
