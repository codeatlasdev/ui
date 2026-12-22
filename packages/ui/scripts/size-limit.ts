// Bundle-size budget for the built package (dist/). Run after `bun run build:pkg`.
//
// Each entry (size-entries.ts) is bundled the way a consumer's bundler would: esbuild, ESM, minified, tree-shaken.
// The metric is gzip bytes of our own code; the Svelte runtime has one budget of its own (#2149).
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { cli } from "../../../scripts/lib/cli.ts";
import { ENTRIES } from "./size-entries.ts";
import { kb } from "./size-format.ts";
import { dist, foreignStrings, measure } from "./size-lib.js";
import { line, nextLimits, over, type Row } from "./size-report.ts";

const B = { type: "boolean" } as const;
const { flags } = cli({
	usage: `usage: bun run --cwd packages/ui size            gzip of each entry against size-limit.json; needs build:pkg
       bun run --cwd packages/ui size --json     the same check, as JSON rows (name, size, limit, top)
       bun run --cwd packages/ui size --total    what a consumer ships: each entry with the Svelte runtime (no check)
       bun run --cwd packages/ui size --update   lower the limits that have room, record new entries (never raises one)
       bun run --cwd packages/ui size --init     write every limit afresh as measured +5% (the owner's call)`,
	options: { json: B, total: B, update: B, init: B },
});

const limitsFile = join(import.meta.dir, "../size-limit.json");

/** Importing `Button` must not drag in other components, stores or the theme engine. */
// announce: Button announces when `loading` ends. sound-bus: the no-op hook behind `sound` (the engine is ./sound).
// route-link: a `Button href` goes to the app's router on a plain click (`setRouter`, #1885), no runtime import.
const BUTTON_ALLOWED =
	/^dist\/(index\.js|components\/(Button|Spinner)\/|i18n\/|utils\/(announce|sound-bus|route-link)\.js$)/;

if (!existsSync(join(dist, "index.js"))) {
	console.error("dist/ not found: run `bun run build:pkg` first");
	process.exit(1);
}
const limits: Record<string, number> = existsSync(limitsFile)
	? JSON.parse(readFileSync(limitsFile, "utf8"))
	: {};
const built = ENTRIES.filter((e) => !e.requires || existsSync(join(dist, e.requires)));

if (flags.total) {
	for (const e of built) {
		const { gzip } = await measure({ ...e, svelte: "bundled" });
		console.log(`${kb(gzip).padStart(10)}  ${e.name}`);
	}
	process.exit(0);
}

const leaks: string[] = [];
const rows: Row[] = [];
for (const e of built) {
	const { gzip, modules, code, top } = await measure(e);
	rows.push({ name: e.name, size: gzip, limit: limits[e.name], top });
	if (e.name !== "root: Button only") continue;
	const leaked = modules.filter((m) => !BUTTON_ALLOWED.test(m));
	if (leaked.length)
		leaks.push(`${e.name}: tree-shaking leak, unexpected modules:\n  ${leaked.join("\n  ")}`);
	// i18n/ is allowed above, so a stray group import is only visible in the text: Button must
	// carry its own strings (and Spinner's), not those of other components.
	const foreign = foreignStrings(code);
	if (foreign.length)
		leaks.push(
			`${e.name}: i18n leak, strings of other components' groups in the bundle:\n  ${foreign.join("\n  ")}\n  Import only the groups a component reads (useMessages(group)); see AGENTS.md > Language (i18n).`
		);
}
// The theme script ships as text inside every page, ahead of the first paint: the real emitted script is measured.
const { themeScript } = (await import(join(dist, "integrations/head/theme-script.js"))) as {
	themeScript(): string;
};
const inline = "inline: theme init script (default theme)";
rows.push({
	name: inline,
	size: gzipSync(themeScript(), { level: 9 }).length,
	limit: limits[inline],
	top: [],
});

const mode = flags.init ? "init" : flags.update ? "update" : undefined;
if (mode) {
	const next = nextLimits(rows, mode);
	writeFileSync(limitsFile, `${JSON.stringify(next, null, "\t")}\n`);
	for (const r of rows) r.limit = next[r.name];
}
if (flags.json) console.log(JSON.stringify(rows, null, "\t"));
else for (const r of rows) (over(r) ? console.error : console.log)(line(r));
for (const l of leaks) console.error(`FAIL   ${l}`);
const failed = rows.filter(over).length + leaks.length;
if (failed) {
	console.error(`\nsize: ${failed} over budget`);
	process.exit(1);
}
