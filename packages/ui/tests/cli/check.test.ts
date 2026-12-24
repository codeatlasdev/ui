import { afterAll, describe, expect, it } from "bun:test";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { buildCatalog } from "../../src/cli/check/catalog.ts";
import { check } from "../../src/cli/check/command.ts";
import { agentReport, jsonReport, textReport } from "../../src/cli/check/format.ts";
import { CatalogError, loadCatalog, loadSheetOf } from "../../src/cli/check/load-catalog.ts";
import { distance, nearest } from "../../src/cli/check/nearest.ts";
import { changedFiles, runCheck } from "../../src/cli/check/run.ts";
import { checkSource, ParseError } from "../../src/cli/check/source.ts";
import { checkSvelte } from "../../src/cli/check/tool.ts";
import { AUTHORING_RULES } from "../../src/cli/rules-off.ts";
import { svelteParser } from "../../src/cli/svelte-parse.ts";
import { built as distBuilt, DIST } from "../_helpers/dist.ts";
import { cleanTmp, tmpDir } from "../_helpers/tmp";

/**
 * The work `run` does on the tree of `src`, as a multiple of one full walk of that tree: every read any walker of the
 * check makes on an AST node or array, counted through `svelteParser` (the one place the CLI parses). A count, not a
 * time: a wall-clock bound measured the machine (#1606), and a ratio of two ~1 ms windows still reached 13-15 in the
 * land gate while it measured 3 everywhere else (#1639). The same file and code always give the same number.
 */
function work(src: string, run: () => unknown): number {
	let reads = 0;
	const proxies = new WeakMap<object, object>();
	const wrap = <T>(v: T): T => {
		if (!v || typeof v !== "object") return v;
		const known = proxies.get(v);
		if (known) return known as T;
		const p = new Proxy(v, {
			get(target, key, receiver) {
				reads++;
				return wrap(Reflect.get(target, key, receiver));
			},
		});
		proxies.set(v, p);
		return p as T;
	};
	const real = svelteParser.parse;
	svelteParser.parse = (s) => wrap(real(s));
	try {
		run();
	} finally {
		svelteParser.parse = real;
	}
	const checked = reads;
	reads = 0;
	const seen = new Set<object>();
	const walkAll = (v: unknown) => {
		if (!v || typeof v !== "object" || seen.has(v)) return;
		seen.add(v);
		for (const k of Object.keys(v)) walkAll((v as Record<string, unknown>)[k]);
	};
	walkAll(wrap(real(src)));
	return checked / reads;
}

afterAll(cleanTmp);

// A small library: Button forwards the rest to a <button> and Badge to a <span>, Stack takes nothing else.
const prop = (name: string) => ({ name, type: "string", optional: true });
const component = (name: string, props: string[], rest?: string[], entry = "@codeatlasdev/ui") =>
	({
		name,
		import: entry,
		source: `${name}.svelte`,
		props: props.map(prop),
		snippets: [prop("children")],
		classes: [],
		styling: { parts: [] },
		tokens: [],
		...(rest ? { rest } : {}),
	}) as never;

const catalog = buildCatalog({
	manifest: {
		components: [
			component("Button", ["variant", "size", "class", "href"], ["button", "a"]),
			component("Badge", ["tone", "label"], ["span"]),
			component("Card", ["class", "gap", "title"]),
			component("TextField", ["label", "error"]),
			component("Checkbox", ["label", "error"]),
			component("Stack", ["gap", "class"]),
			component("LineChart", ["data"], undefined, "@codeatlasdev/ui/charts"),
		],
		exports: [{ name: "toast", import: "@codeatlasdev/ui", kind: "const" } as never],
		entryNames: { "@codeatlasdev/ui": ["DateValue"] },
	},
	parts: {
		components: [
			{
				name: "Button",
				parts: [
					{ name: "ca-btn", stable: true },
					{ name: "ca-btn__icon", stable: true },
					{ name: "ca-btn__ripple", stable: false },
				],
			},
		],
	},
	packageExports: [".", "./charts", "./styles/presets/*.css"],
	utilitiesCss: ".ca-sr-only { position: absolute }",
});

const at = (f: { source: { line: number; column: number }; rule: string }) =>
	`${f.source.line}:${f.source.column} ${f.rule}`;
const run = (src: string, options = {}) =>
	checkSource("a.svelte", src, catalog, { guard: false, ...options });

describe("touching-blocks: fields straight in a Card with no gap (#2268)", () => {
	const lib = 'import { Card, Checkbox, Stack, TextField } from "@codeatlasdev/ui";';
	const found = (markup: string) => run(`<script>${lib}</script>\n${markup}`).map(at);
	const field = (name: string) => `<TextField label="${name}" />`;

	it("reports the second field, once", () => {
		expect(
			found(
				`<Card title="Data">\n${field("Name")}\n<!-- b -->\n${field("Owner")}\n${field("Value")}\n</Card>`
			)
		).toEqual(["5:1 touching-blocks"]);
	});

	it("accepts a card that lays its content out, a wrapper, one field, choices and fields apart", () => {
		const two = field("Name") + field("Owner");
		for (const ok of [
			`<Card gap="md">${two}</Card>`,
			`<Card class="form">${two}</Card>`,
			`<Card {...rest}>${two}</Card>`,
			`<Card><Stack gap="4">${two}</Stack></Card>`,
			`<Card>${field("Name")}</Card>`,
			`<Card>${field("Name")}<hr />${field("Owner")}</Card>`,
			'<Card><Checkbox label="A" /><Checkbox label="B" /></Card>',
		])
			expect([ok, found(ok)]).toEqual([ok, []]);
	});
});

describe("unknown-token: a var(--ca-*) the library and the app never define (#1891)", () => {
	const withTokens = buildCatalog({
		manifest: { components: [], exports: [] },
		parts: { components: [{ name: "Card", parts: [], variables: ["--ca-card-padding"] }] },
		packageExports: ["."],
		// A global sheet's knob read with a default is public; a read with no default declares nothing.
		stylesCss:
			":root { scroll-padding-top: var(--ca-sticky-top, 0px); }\n.a { gap: var(--ca-space-0); }",
		tokens: {
			tokens: [
				"--ca-font-size-body1",
				"--ca-font-size-body2",
				"--ca-font-size-caption",
				"--ca-font-size-h1",
				"--ca-border-width-strong",
			].map((name) => ({ name })),
		},
	});
	const found = (src: string, file = "a.css", declared?: () => ReadonlySet<string>) =>
		checkSource(file, src, withTokens, { guard: false, declared })
			.filter((f) => f.rule === "unknown-token")
			.map((f) => `${f.source.line}:${f.source.column} ${f.fix}`);

	it("flags a guessed name, with the token it meant", () => {
		const [hit, ...rest] = found(".a {\n  font-size: var(--ca-font-size-sm);\n}");
		expect(rest).toEqual([]);
		expect(hit).toStartWith("2:14 ");
		expect(hit).toContain("`--ca-font-size-body2`");
		expect(found(".a { border: var(--ca-border-strong) solid; }")[0]).toContain(
			"`--ca-border-width-strong`"
		);
	});

	it("still flags a guessed name that has a fallback", () => {
		expect(found(".a { font-size: var(--ca-font-size-md, 14px); }")[0]).toContain(
			"`--ca-font-size-body1`"
		);
	});

	it("passes a token, a component variable and a name the app declares", () => {
		expect(
			found(".a { font-size: var(--ca-font-size-body2); padding: var(--ca-card-padding); }")
		).toEqual([]);
		expect(found(":root { --ca-app-gutter: 12px; }\n.a { margin: var(--ca-app-gutter); }")).toEqual(
			[]
		);
		expect(
			found(".a { margin: var(--ca-app-gutter); }", "a.css", () => new Set(["--ca-app-gutter"]))
		).toEqual([]);
	});

	it("reads the app's declarations only for a name it does not know (#2013)", () => {
		let asked = 0;
		const declared = () => (asked++, new Set<string>());
		found(".a { font-size: var(--ca-font-size-body2); }", "a.css", declared);
		expect(asked).toBe(0);
		found(".a { margin: var(--ca-app-gutter); }", "a.css", declared);
		expect(asked).toBe(1);
	});

	it("passes a name another file of the app declares, also when only one file is checked", () => {
		const root = project({
			"src/app.css": ":root { --ca-app-gutter: 12px; }\n",
			"src/a.svelte": "<p>x</p>\n<style>\n  p { margin: var(--ca-app-gutter); }\n</style>\n",
		});
		const rulesOf = (targets: string[]) =>
			runCheck(targets, withTokens, { cwd: root, guard: false }).findings.map((f) => f.rule);
		expect(rulesOf(["src/a.svelte"])).toEqual([]);
		expect(rulesOf(["src"])).toEqual([]);
	});

	it("skips a name built at run time in markup, and the app's theme domain tokens", () => {
		expect(found('<div style="color: var(--ca-semantic-{tone})"></div>', "a.svelte")).toEqual([]);
		expect(found('<script>const c = "var(--ca-text-" + role + ")";</script>', "a.svelte")).toEqual(
			[]
		);
		expect(found(".won { color: var(--ca-token-status-won); }")).toEqual([]);
	});

	it("passes a style:--ca-x directive and a knob of the library's sheets, and ignores comments", () => {
		const svelte =
			"<div style:--ca-grid-cols={n}></div>\n<style>\n  div { grid-template-columns: repeat(var(--ca-grid-cols), 1fr); }\n</style>\n";
		expect(found(svelte, "a.svelte")).toEqual([]);
		expect(found(".a { top: var(--ca-sticky-top); }")).toEqual([]);
		expect(found("/* was var(--ca-font-size-sm) */\n.a { color: red; }")).toEqual([]);
		expect(found(".a { gap: var(--ca-space-0); }")).toHaveLength(1);
	});

	it("does not run without the token manifest", () => {
		expect(
			checkSource("a.css", ".a { font-size: var(--ca-font-size-sm); }", catalog, {
				guard: false,
			}).filter((f) => f.rule === "unknown-token")
		).toEqual([]);
	});
});

describe("sheet-import: a class of an opt-in sheet the app never imports (#1856)", () => {
	const TEXT = "@codeatlasdev/ui/styles/text.css";
	const withSheets = buildCatalog({
		manifest: { components: [], exports: [] },
		parts: {
			components: [],
			stylesheets: [
				{ name: "styles/text.css", import: TEXT, parts: [{ name: "ca-clamp", stable: true }] },
				{
					name: "styles/prose.css",
					import: "@codeatlasdev/ui/styles/global.css",
					parts: [{ name: "ca-prose", stable: true }],
				},
			],
		},
		packageExports: ["."],
	});
	const findings = (files: Record<string, string>, targets = ["src"]) =>
		runCheck(targets, withSheets, { cwd: project(files), guard: false }).findings.filter(
			(f) => f.rule === "sheet-import"
		);
	const PAGE = '<p class="ca-clamp">long text</p>\n<p class="ca-clamp">more</p>\n';

	it("reports one finding per file, with the import as the fix", () => {
		const [hit, ...rest] = findings({ "src/a.svelte": PAGE });
		expect(rest).toEqual([]);
		expect(at(hit)).toBe("1:11 sheet-import");
		expect(hit.fix).toContain(`import "${TEXT}";`);
	});

	it("passes when any file imports the sheet, also when only one file is checked", () => {
		const layout = { "src/a.svelte": PAGE, "src/routes/+layout.ts": `import "${TEXT}";\n` };
		expect(findings(layout)).toEqual([]);
		expect(findings(layout, ["src/a.svelte"])).toEqual([]);
		expect(findings({ "src/a.svelte": PAGE, "src/app.css": `@import "${TEXT}";\n` })).toEqual([]);
	});

	it("ignores a selector in <style>, CSS files and a class global.css ships", () => {
		const styled =
			'<p class="ca-prose">x</p>\n<style>\n  :global(.ca-clamp) { color: red; }\n</style>\n';
		expect(findings({ "src/a.svelte": styled, "src/b.css": ".ca-clamp { gap: 0; }\n" })).toEqual(
			[]
		);
	});

	it.skipIf(!distBuilt("parts.json"))("reads the opt-in sheets from the built parts.json", () => {
		const sheetOf = loadSheetOf(DIST);
		expect(sheetOf.get("ca-truncate")).toBe(TEXT);
		// materials.css has its own export but global.css bundles it: its classes need no import.
		expect(sheetOf.has("ca-surface")).toBe(false);
	});
});

describe("nearest name", () => {
	it("counts a swap of neighbours as one edit", () => {
		expect(distance("varient", "variant")).toBe(1);
		expect(distance("recieve", "receive")).toBe(1);
		expect(nearest("tpye", ["type", "size"])).toEqual(["type"]);
		expect(distance("abc", "abc")).toBe(0);
		expect(distance("kitten", "sitting")).toBe(3);
	});

	it("returns the closest real names, nearest first, and nothing for a far name", () => {
		expect(nearest("Buton", ["Button", "Badge", "Stack"])).toEqual(["Button"]);
		expect(nearest("classname", ["class", "variant"])).toEqual([]);
		expect(nearest("variant", ["Variant", "variants", "size"])).toEqual(["Variant", "variants"]);
		expect(nearest("zzz", ["Button"])).toEqual([]);
	});
});

describe("check: planted defects", () => {
	const src = `<script lang="ts">
  import { Button, Buton, Badge, Stack, toast } from "@codeatlasdev/ui";
  import { LineChart } from "@codeatlasdev/ui/charts";
  import Card from "@codeatlasdev/ui/dist/components/Card/Card.svelte";
  import { Missing } from "@codeatlasdev/ui/charts";
</script>

<Button varient="filled" size="sm" onclick={() => toast("x")}>Save</Button>
<Badge title="ok" aria-label="n" data-id="1" tone="x" href="/no" />
<Stack gap="2" className="wide" />
<LineChart data={[]} />
`;

	it("reports exactly the planted findings, each with a fix that names the real API", () => {
		const found = run(src);
		expect(found.map(at)).toEqual([
			"2:20 unknown-component",
			"4:20 internal-import",
			"5:12 unknown-component",
			"8:9 unknown-prop",
			"9:55 unknown-prop",
			"10:16 unknown-prop",
		]);
		const [buton, deep, missing, varient, href, className] = found;
		expect(buton.measured).toBe("`Buton` is not exported by `@codeatlasdev/ui`");
		expect(buton.fix).toStartWith("Did you mean `Button`?");
		expect(deep.fix).toContain('import { Card } from "@codeatlasdev/ui"');
		expect(missing.measured).toContain("`Missing` is not exported by `@codeatlasdev/ui/charts`");
		expect(missing.fix).toContain("`@codeatlasdev/ui/charts` has no such name");
		expect(varient.measured).toBe("`Button` has no prop `varient`");
		expect(varient.fix).toBe("Use `variant`.");
		expect(href.measured).toBe("`Badge` has no prop `href`");
		expect(className.fix).toBe("Use `class`.");
		for (const f of found) {
			expect(f.source.file).toBe("a.svelte");
			expect(f.severity).toBe("error");
			expect(f.fix.length).toBeGreaterThan(0);
			expect(f.check.length).toBeGreaterThan(0);
		}
	});

	it("does not flag a valid forwarded attribute, data-*, aria-*, a handler or a type-only name", () => {
		expect(
			run(`<script>import { Badge, Button, Stack } from "@codeatlasdev/ui";</script>
<Badge title="t" id="b" role="status" lang="pt" aria-label="n" data-x="1" onclick={f} onkeydown={f} tabindex="0" />
<Button type="submit" disabled form="f" name="n" popovertarget="p" target="_blank" rel="noopener" />
<Stack gap="1" aria-hidden="true" data-a="b" onpointerdown={f} />`)
		).toEqual([]);
	});

	it("reads type-only entry names, namespace imports, bindings and snippets", () => {
		const found = run(`<script lang="ts">
  import { type DateValue, Stack } from "@codeatlasdev/ui";
  import * as UI from "@codeatlasdev/ui";
</script>
<UI.Stack gap="1" nope="x" />
<UI.Unknown />
<Stack bind:value={v} bind:this={el} gap="1">{#snippet footer()}x{/snippet}</Stack>`);
		expect(found.map((f) => `${f.rule} ${f.measured}`)).toEqual([
			"unknown-prop `Stack` has no prop `nope`",
			"unknown-prop `Stack` has no prop `value`",
			"unknown-prop `Stack` has no prop `footer`",
		]);
	});

	it("names an export of another entry point when the name is imported from the wrong one", () => {
		const [f] = run(`<script>import { LineChart } from "@codeatlasdev/ui";</script>`);
		expect(f.rule).toBe("unknown-component");
		expect(f.fix).toBe(
			"`LineChart` is exported by `@codeatlasdev/ui/charts`: import it from there."
		);
	});

	it("leaves other packages, relative imports and entries it does not list alone", () => {
		expect(
			run(`<script>
  import { x } from "bits-ui";
  import { y } from "./local.ts";
  import "@codeatlasdev/ui/styles/presets/ocean.css";
</script>`)
		).toEqual([]);
	});

	it("rejects a default import and a path inside the package for any extension", () => {
		const found = run(`<script>
  import Button from "@codeatlasdev/ui";
  import { x } from "@codeatlasdev/ui/src/lib/index.ts";
  import { Card } from "../node_modules/@codeatlasdev/ui/dist/index.js";
</script>`);
		expect(found.map((f) => `${f.rule}: ${f.measured}`)).toEqual([
			"unknown-component: `@codeatlasdev/ui` has no default export",
			"internal-import: `@codeatlasdev/ui/src/lib/index.ts` is a file of the package, not an entry point",
			"internal-import: `../node_modules/@codeatlasdev/ui/dist/index.js` is a file of the package, not an entry point",
		]);
	});

	it("optional-peer: a value import of an entry whose peer is not installed, with the install command (#1621)", () => {
		const peers = (installed: string[]) => ({
			peerProblem: (p: string) =>
				installed.includes(p) ? undefined : { listed: false, fix: `bun add ${p}` },
		});
		const src = `<script lang="ts">
  import { LineChart } from "@codeatlasdev/ui/charts";
  import type { Bar } from "@codeatlasdev/ui/table";
  import { Button } from "@codeatlasdev/ui";
</script>
<LineChart data={[]} /><Button />`;
		const found = checkSource("a.svelte", src, catalog, { guard: false, ...peers([]) });
		const peer = found.filter((f) => f.rule === "optional-peer");
		expect(peer.map((f) => `${f.source.line}:${f.source.column} ${f.measured} | ${f.fix}`)).toEqual(
			[
				"2:29 `@codeatlasdev/ui/charts` (charts) needs the optional peer `echarts`, which is not installed | bun add echarts",
			]
		);
		expect(peer[0].severity).toBe("error");
		expect(peer[0].message).toContain(peer[0].check);
		const ok = checkSource("a.svelte", src, catalog, { guard: false, ...peers(["echarts"]) });
		expect(ok.filter((f) => f.rule === "optional-peer")).toEqual([]);
		// A type-only import is erased: the build does not need the peer for it.
		const typed = `<script lang="ts">import type { LineChart } from "@codeatlasdev/ui/charts";</script>`;
		expect(
			checkSource("a.svelte", typed, catalog, { guard: false, ...peers([]) }).filter(
				(f) => f.rule === "optional-peer"
			)
		).toEqual([]);
		// Without a project to look at (the MCP `check_svelte` snippet) the rule does not run.
		const none = checkSource("a.svelte", src, catalog, { guard: false });
		expect(none.filter((f) => f.rule === "optional-peer")).toEqual([]);
	});

	it("uses the registry's wording and severity for every rule it reports", () => {
		for (const f of run(src)) {
			expect(f.message).toContain(`Fix: ${f.fix}`);
			expect(f.message).toContain(f.check);
		}
	});

	it("throws a ParseError with the position for a file Svelte cannot parse", () => {
		expect(() => run("<div>\n  <Button\n")).toThrow(ParseError);
		try {
			run("<div>\n  <Button\n");
		} catch (e) {
			expect((e as ParseError).line).toBeGreaterThan(0);
			expect((e as ParseError).file).toBe("a.svelte");
		}
	});
});

describe("check: stylesheets and the lint rules", () => {
	it("flags app CSS on a .ca-* class that is not a stable part, at its position", () => {
		const css = `.row .ca-btn__ripple { color: red; }
.ca-btn { margin: 0; }
.ca-sr-only { margin: 0; }
/* ca-ui-workaround(#12): no hook yet */
.a :global(.ca-btn__ripple) { color: red; }
.ca-btn__missing { margin: 0; }
`;
		const found = checkSource("app.css", css, catalog, { guard: false });
		expect(found.map((f) => `${at(f)} ${f.measured}`)).toEqual([
			"1:6 part-override `.ca-btn__ripple` is not a stable part",
			"6:1 part-override `.ca-btn__missing` is not a stable part",
		]);
		expect(found[1].fix).toContain("Did you mean `.ca-btn__icon`");
	});

	it("checks the style block of a component too", () => {
		const found = run(
			`<div class="x" />\n<style>\n  .x .ca-btn__ripple { color: var(--ca-text-primary); }\n</style>`
		);
		expect(found.map(at)).toEqual(["3:6 part-override"]);
	});

	it("reuses the ui-guard rules under their registry ids, with positions", () => {
		const found = checkSource(
			"a.svelte",
			`<div style="color: red" class="x">hi</div>\n<style>\n  .x { color: #ff0000; padding: 13px; }\n</style>`,
			catalog
		);
		expect(found.map((f) => `${f.source.line} ${f.rule}`)).toEqual([
			"1 inline-style",
			"1 i18n-literal",
			"3 literal-color",
			"3 literal-size",
		]);
		expect(found.every((f) => f.source.column >= 1)).toBe(true);
		const hex = found.find((f) => f.rule === "literal-color");
		expect(hex?.source).toEqual({ file: "a.svelte", line: 3, column: 15 });
	});

	it("does not report a `global-ca` on the line of a part override twice", () => {
		const found = checkSource(
			"a.svelte",
			`<div class="x" />\n<style>\n  .x :global(.ca-btn__ripple) { color: var(--ca-text-primary); }\n</style>`,
			catalog
		);
		expect(found.map((f) => f.rule)).toEqual(["part-override"]);
	});

	it("passes a clean component", () => {
		expect(
			checkSource(
				"a.svelte",
				`<script>\n  import { Button, Stack } from "@codeatlasdev/ui";\n  import { m } from "$lib/messages";\n</script>\n\n<Stack gap="2">\n  <Button variant="filled" size="sm">{m.save}</Button>\n</Stack>\n\n<style>\n  .x { color: var(--ca-text-primary); padding: var(--ca-space-3); }\n</style>`,
				catalog
			)
		).toEqual([]);
	});
});

// The bound: at most 4 walks of the tree. Today 1.7 (this file) and 0.7 (the largest demo); a checker that re-walks
// the tree once per 10 lines reads 22 and 5.0 (#1639).
describe("check: work", () => {
	it("checks a 700-line component in a few walks of its tree", () => {
		const body = Array.from(
			{ length: 150 },
			(_, i) =>
				`  <Stack gap="${i}" class="r${i}"><Button variant="filled" size="sm" onclick={() => go(${i})}>{m.label${i}}</Button><Badge tone="x" title={t(${i})} /></Stack>`
		).join("\n");
		const src = `<script lang="ts">\n  import { Stack, Button, Badge } from "@codeatlasdev/ui";\n</script>\n${body}\n<style>\n${Array.from({ length: 150 }, (_, i) => `  .r${i} { padding: var(--ca-space-2); }`).join("\n")}\n</style>`;
		expect(src.split("\n").length).toBeGreaterThan(300);
		run(src);
		expect(checkSource("big.svelte", src, catalog)).toBeArray();
		expect(work(src, () => checkSource("big.svelte", src, catalog))).toBeLessThan(4);
	});
});

const built = distBuilt("components.json");
const ROOT = join(import.meta.dir, "../../../..");

describe.skipIf(!built)("check: the real manifest and the docs demos", () => {
	// The body of a skipped `describe` still runs to collect its tests: read the manifest only when it exists (#1609).
	const real = built ? loadCatalog(DIST) : (undefined as never);
	const demos = [...new Bun.Glob("site/src/demos/**/*.svelte").scanSync(ROOT)].sort();

	it("reads every entry point, component and stable part of the built package", () => {
		expect(real.exportsAt.get("@codeatlasdev/ui")?.has("Button")).toBe(true);
		expect(real.exportsAt.get("@codeatlasdev/ui")?.has("DateValue")).toBe(true);
		expect(real.exportsAt.get("@codeatlasdev/ui/table")?.has("SortingState")).toBe(true);
		expect(real.stableParts.has("ca-btn")).toBe(true);
		expect(real.stableParts.has("ca-sr-only")).toBe(true);
		expect(demos.length).toBeGreaterThan(300);
	});

	// What a screen is written like (`check-authoring.test.ts`) is another question than what it names.
	const names = { guard: false, off: AUTHORING_RULES as never };

	it("finds no unknown component, prop, deep import or part override in any demo", () => {
		const found = demos.flatMap((file) =>
			checkSource(file, readFileSync(join(ROOT, file), "utf8"), real, names).map(
				(f) => `${at(f)} ${file}: ${f.measured}`
			)
		);
		expect(found).toEqual([]);
	});

	it("is not blind: a typo planted in a demo is found, with the real prop in the fix", () => {
		const file = demos.find((f) =>
			/<Button[^>]* variant=/.test(readFileSync(join(ROOT, f), "utf8"))
		) as string;
		const src = readFileSync(join(ROOT, file), "utf8");
		const typo = src.replace(/(<Button[^>]*?) variant=/, "$1 varient=");
		const found = checkSource(file, typo, real, names);
		expect(found.map((f) => `${f.rule} ${f.measured} | ${f.fix}`)).toEqual([
			"unknown-prop `Button` has no prop `varient` | Use `variant`.",
		]);
	});

	it("checks the largest demo in a few walks of its tree", () => {
		const biggest = demos.reduce((a, b) =>
			readFileSync(join(ROOT, b)).length > readFileSync(join(ROOT, a)).length ? b : a
		);
		const src = readFileSync(join(ROOT, biggest), "utf8");
		expect(work(src, () => checkSource(biggest, src, real))).toBeLessThan(4);
	});

	it("reads the manifest of the package it is installed with", () => {
		expect(() => loadCatalog(join(import.meta.dir, "no-dist"))).toThrow(CatalogError);
	});
});

function project(files: Record<string, string>) {
	const root = tmpDir("ca-check-");
	for (const [path, content] of Object.entries(files)) {
		mkdirSync(dirname(join(root, path)), { recursive: true });
		writeFileSync(join(root, path), content);
	}
	return root;
}

const BAD = `<script>\n  import { Button } from "@codeatlasdev/ui";\n</script>\n<Button varient="x">{m.go}</Button>\n`;
const GOOD = `<script>\n  import { Button } from "@codeatlasdev/ui";\n</script>\n<Button variant="filled">{m.go}</Button>\n`;

describe("runCheck and changedFiles", () => {
	it("lists a missing file and a file that does not parse as errors, never as a pass", () => {
		const root = project({ "src/a.svelte": GOOD, "src/broken.svelte": "<div>\n<Button\n" });
		const r = runCheck(["src", "nope.svelte"], catalog, { cwd: root, guard: false });
		expect(r.files).toEqual(["src/a.svelte", "src/broken.svelte"]);
		expect(r.findings).toEqual([]);
		expect(r.errors.map((e) => e.file)).toEqual(["nope.svelte", "src/broken.svelte"]);
		expect(r.errors[0].message).toBe("no such file");
		expect(r.errors[1].message).toStartWith("does not parse:");
	});

	it("takes the changed files against HEAD plus the untracked ones, only the kinds it reads", () => {
		const calls: string[][] = [];
		const files = changedFiles("/x", (args) => {
			calls.push(args);
			return args[0] === "diff"
				? ["src/a.svelte", "README.md", "src/b.ts", "app.css"]
				: ["src/new.svelte", "src/a.svelte"];
		});
		expect(files).toEqual(["app.css", "src/a.svelte", "src/new.svelte"]);
		expect(calls[0]).toEqual(["diff", "--name-only", "--relative", "--diff-filter=d", "HEAD"]);
		expect(calls[1]).toEqual(["ls-files", "--others", "--exclude-standard"]);
	});

	it("falls back to the tracked files in a repository with no commit", () => {
		const files = changedFiles("/x", (args) => {
			if (args[0] === "diff") throw new Error("bad revision 'HEAD'");
			return args[0] === "ls-files" && args[1] === "--cached" ? ["src/a.svelte"] : [];
		});
		expect(files).toEqual(["src/a.svelte"]);
	});
});

describe("codeatlas-ui check", () => {
	const env = (cwd: string, extra = {}) => {
		const out: string[] = [];
		const err: string[] = [];
		return {
			out,
			err,
			env: {
				cwd,
				catalog: () => catalog,
				out: (t: string) => out.push(t),
				err: (t: string) => err.push(t),
				...extra,
			},
		};
	};

	it("exits 2 and prints file:line rule: message (fix) for a file with a defect, grouped by file", async () => {
		const root = project({ "src/a.svelte": BAD, "src/b.svelte": BAD });
		const { out, env: e } = env(root);
		expect(await check({ targets: ["src"], changed: false }, e)).toBe(2);
		expect(out).toHaveLength(1);
		const blocks = out[0].split("\n\n");
		expect(blocks).toHaveLength(2);
		expect(blocks[0]).toStartWith(
			"src/a.svelte:4:9 unknown-prop: `Button` has no prop `varient` (Use `variant`.)"
		);
		expect(blocks[1]).toStartWith("src/b.svelte:4:9 unknown-prop:");
	});

	it("prints ✓ pass and exits 0 for a clean file, so the fixed file passes where the broken one failed", async () => {
		const root = project({ "src/a.svelte": GOOD });
		const { out, env: e } = env(root);
		expect(await check({ targets: ["src/a.svelte"], changed: false }, e)).toBe(0);
		expect(out).toEqual(["✓ pass"]);
	});

	it("exits 1 when a file cannot be checked, and when the package is not built", async () => {
		const root = project({ "src/broken.svelte": "<div>\n<Button\n" });
		const a = env(root);
		expect(await check({ targets: ["src"], changed: false }, a.env)).toBe(1);
		expect(a.out[0]).toContain("src/broken.svelte: could not check: does not parse:");
		const b = env(root, {
			catalog: () => {
				throw new CatalogError("dist/components.json is missing: build the package");
			},
		});
		expect(await check({ targets: ["src"], changed: false }, b.env)).toBe(1);
		expect(b.err).toEqual(["dist/components.json is missing: build the package"]);
	});

	it("checks only the changed files with --changed, and passes when nothing changed", async () => {
		const root = project({ "src/a.svelte": BAD, "src/b.svelte": GOOD });
		const some = env(root, {
			git: (args: string[]) => (args[0] === "diff" ? ["src/b.svelte"] : []),
		});
		expect(await check({ targets: [], changed: true }, some.env)).toBe(0);
		expect(some.out).toEqual(["✓ pass"]);
		const both = env(root, {
			git: (args: string[]) => (args[0] === "diff" ? ["src/a.svelte"] : []),
		});
		expect(await check({ targets: [], changed: true }, both.env)).toBe(2);
		const none = env(root, { git: () => [] });
		expect(await check({ targets: [], changed: true }, none.env)).toBe(0);
		const notRepo = env(root, {
			git: () => {
				throw new Error("fatal: not a git repository");
			},
		});
		expect(await check({ targets: [], changed: true }, notRepo.env)).toBe(1);
		expect(notRepo.err[0]).toContain("--changed needs a git repository");
	});

	it("takes the lint rules of ui-guard.config.json (forbiddenTerms)", async () => {
		const root = project({
			"src/a.svelte": GOOD.replace("{m.go}", "Cliente"),
			"ui-guard.config.json": JSON.stringify({
				forbiddenTerms: [{ term: "cliente", use: "pessoa" }],
			}),
		});
		const { out, env: e } = env(root);
		expect(await check({ targets: ["src"], changed: false }, e)).toBe(2);
		expect(out[0]).toContain("forbidden-term");
	});

	it("prints json with the ADR Finding shape and agent text with the loop rule", async () => {
		const root = project({ "src/a.svelte": BAD });
		const json = env(root);
		expect(await check({ targets: ["src"], changed: false, format: "json" }, json.env)).toBe(2);
		const parsed = JSON.parse(json.out[0]);
		expect(Object.keys(parsed)).toEqual(["files", "findings", "errors"]);
		expect(parsed.findings[0]).toMatchObject({
			rule: "unknown-prop",
			severity: "error",
			fix: "Use `variant`.",
			source: { file: "src/a.svelte", line: 4, column: 9 },
		});
		expect(parsed.findings[0].check).toBeString();
		expect(parsed.findings[0].why).toBeString();
		const agent = env(root);
		await check({ targets: ["src"], changed: false, format: "agent" }, agent.env);
		expect(agent.out[0]).toStartWith(
			"codeatlas-ui check: 1 finding in 1 file.\n- src/a.svelte:4:9 unknown-prop"
		);
		expect(agent.out[0]).toContain("Stop after 3 rounds");
	});

	it("rejects an unknown format or emit target, and files together with --changed", async () => {
		const root = project({ "src/a.svelte": GOOD });
		for (const args of [
			{ targets: [], changed: false, format: "xml" },
			{ targets: [], changed: false, emit: "vim" },
			{ targets: ["src"], changed: true },
		]) {
			const { err, env: e } = env(root);
			expect(await check(args, e)).toBe(1);
			expect(err).toHaveLength(1);
		}
	});

	it("formats never lose a finding", () => {
		const result = { files: ["a"], findings: run(BAD), errors: [] };
		expect(textReport(result).split("\n")).toHaveLength(result.findings.length);
		expect(JSON.parse(jsonReport(result)).findings).toHaveLength(result.findings.length);
		expect(agentReport({ files: [], findings: [], errors: [] })).toBe("");
	});
});

describe("codeatlas-ui check --emit", () => {
	const run = async (emitTarget: string, stdin?: string) => {
		const root = project({ "src/a.svelte": BAD });
		const out: string[] = [];
		const code = await check(
			{ targets: ["src"], changed: false, emit: emitTarget },
			{
				cwd: root,
				catalog: () => catalog,
				out: (t) => out.push(t),
				err: () => {},
				readStdin: stdin === undefined ? undefined : async () => stdin,
			}
		);
		return { code, out };
	};

	it("prints the agent's envelope and exits 0 even with findings (the finding is the message)", async () => {
		const { code, out } = await run("claude");
		expect(code).toBe(0);
		expect(JSON.parse(out[0]).hookSpecificOutput.additionalContext).toContain(
			"src/a.svelte:4:9 unknown-prop"
		);
	});

	it("blocks the stop, counting the rounds in a row, then lets it end with the findings listed", async () => {
		const root = project({ "src/a.svelte": BAD });
		const stop = async (stdin: string, now: number) => {
			const out: string[] = [];
			await check(
				{ targets: ["src"], changed: false, emit: "claude-stop" },
				{
					cwd: root,
					catalog: () => catalog,
					out: (t) => out.push(t),
					err: () => {},
					readStdin: async () => stdin,
					now: () => now,
				}
			);
			return JSON.parse(out[0]);
		};
		expect((await stop('{"stop_hook_active":false}', 1)).decision).toBe("block");
		expect((await stop('{"stop_hook_active":true}', 2)).decision).toBe("block");
		expect((await stop('{"stop_hook_active":true}', 3)).decision).toBe("block");
		const last = await stop('{"stop_hook_active":true}', 4);
		expect(last.decision).toBeUndefined();
		expect(last.systemMessage).toContain("src/a.svelte:4:9 unknown-prop");
		// a stop that did not continue starts a new turn: blocked again
		expect((await stop('{"stop_hook_active":false}', 5)).decision).toBe("block");
		// a hook input that is not JSON counts as a stop that did not continue
		expect((await stop("not json", 6)).decision).toBe("block");
	});

	it("PostToolUse hook: the page that imports a subpath is reported when package.json lists the peer but nothing installed it (#1633)", async () => {
		const root = project({
			"package.json": JSON.stringify({ dependencies: { svelte: "^5" } }),
			"bun.lock": "",
			"src/routes/+page.svelte": "<h1>hi</h1>\n",
		});
		// What the agent does: imports the subpath in the page and lists the peer, but does not install it.
		writeFileSync(
			join(root, "package.json"),
			JSON.stringify({ dependencies: { svelte: "^5", echarts: "^6" } })
		);
		writeFileSync(
			join(root, "src/routes/+page.svelte"),
			`<script lang="ts">\n  import { LineChart } from "@codeatlasdev/ui/charts";\n</script>\n<LineChart data={[]} />\n`
		);
		const hook = async () => {
			const out: string[] = [];
			const code = await check(
				{ targets: [], changed: true, emit: "claude" },
				{
					cwd: root,
					catalog: () => catalog,
					out: (t) => out.push(t),
					err: () => {},
					// What `git diff` lists after the agent's edits: package.json is not a checked file, the page is.
					git: (args: string[]) =>
						args[0] === "diff" ? ["package.json", "src/routes/+page.svelte"] : [],
				}
			);
			return { code, text: JSON.parse(out[0]).hookSpecificOutput?.additionalContext as string };
		};
		const before = await hook();
		expect(before.code).toBe(0);
		expect(before.text).toContain("src/routes/+page.svelte:2:");
		expect(before.text).toContain("optional-peer");
		expect(before.text).toContain("listed in package.json but not installed");
		expect(before.text).toContain("bun install");
		// Once installed, the same edit passes.
		mkdirSync(join(root, "node_modules/echarts"), { recursive: true });
		writeFileSync(join(root, "node_modules/echarts/package.json"), "{}");
		expect((await hook()).text).toBeUndefined();
	});

	it("exits 1 and prints no envelope when the check could not run", async () => {
		const out: string[] = [];
		const code = await check(
			{ targets: ["src"], changed: false, emit: "codex" },
			{
				cwd: project({}),
				catalog: () => {
					throw new CatalogError("dist is missing");
				},
				out: (t) => out.push(t),
				err: () => {},
			}
		);
		expect(code).toBe(1);
		expect(out).toEqual([]);
	});
});

describe("check: a rule turned off in ui-guard.config.json (#1888)", () => {
	it("drops that rule's findings and keeps the others", () => {
		const src = "<h1>Clientes</h1>\n<style>\n  h1 { color: #ff0000; }\n</style>\n";
		const rulesOf = (config?: object) => {
			const root = project({
				"messages/pt.json": "{}",
				"src/a.svelte": src,
				...(config ? { "ui-guard.config.json": JSON.stringify(config) } : {}),
			});
			return (
				checkSvelte({ path: "src/a.svelte" }, catalog, root).result?.findings.map((f) => f.rule) ??
				[]
			);
		};
		// Registry ids: the guard's `hex` is the `literal-color` finding of check.
		expect(rulesOf()).toEqual(["i18n-literal", "literal-color"]);
		expect(rulesOf({ rules: { "i18n-literal": "off" } })).toEqual(["literal-color"]);
	});
});

describe("check_svelte engine", () => {
	it("fails a source with a nonexistent prop and passes it once corrected", () => {
		const bad = checkSvelte({ source: BAD, file: "Screen.svelte" }, catalog, tmpDir("ca-cs-"));
		expect(bad.ok).toBe(true);
		expect(bad.text).toContain(
			"Screen.svelte:4:9 unknown-prop: `Button` has no prop `varient` (Use `variant`.)"
		);
		const good = checkSvelte({ source: GOOD }, catalog, tmpDir("ca-cs-"));
		expect(good).toEqual({ ok: true, text: "✓ pass", result: good.result });
	});

	it("reads a path under the working directory and refuses other files", () => {
		const root = project({ "src/a.svelte": BAD, "notes.txt": "x" });
		expect(checkSvelte({ path: "src/a.svelte" }, catalog, root).text).toContain(
			"src/a.svelte:4:9 unknown-prop"
		);
		expect(checkSvelte({ path: "notes.txt" }, catalog, root).ok).toBe(false);
		expect(checkSvelte({ path: "src/none.svelte" }, catalog, root).ok).toBe(false);
	});

	it("reports a source that does not parse as not checkable", () => {
		const r = checkSvelte({ source: "<div>\n<Button\n" }, catalog, tmpDir("ca-cs-"));
		expect(r.ok).toBe(false);
		expect(r.text).toContain("could not check");
	});
});

describe("check --emit <agent>-stop and the audit of the changed routes (#1810)", () => {
	const stop = async (
		files: Record<string, string>,
		audit: () => Promise<{ block?: string; note?: string }>
	) => {
		const out: string[] = [];
		const err: string[] = [];
		let audited = 0;
		await check(
			{ targets: ["src"], changed: false, emit: "claude-stop" },
			{
				cwd: project(files),
				catalog: () => catalog,
				out: (t) => out.push(t),
				err: (t) => err.push(t),
				readStdin: async () => '{"stop_hook_active":false}',
				stopAudit: () => (audited++, audit()),
			}
		);
		return { out: out[0] ? JSON.parse(out[0]) : null, err, audited };
	};

	it("blocks a clean tree on what the audit found", async () => {
		const r = await stop(
			{ "src/a.svelte": GOOD, "ui-guard.config.json": '{ "stopAudit": true }' },
			async () => ({
				block: "Audit of the routes: label-overflow",
			})
		);
		expect(r.out).toEqual({ decision: "block", reason: "Audit of the routes: label-overflow" });
	});

	it("lets a clean audit stop, and says why one was skipped", async () => {
		const r = await stop(
			{ "src/a.svelte": GOOD, "ui-guard.config.json": '{ "stopAudit": true }' },
			async () => ({
				note: "audit skipped: web is failed",
			})
		);
		expect(r.out).toEqual({});
		expect(r.err).toContain("audit skipped: web is failed");
	});

	it("audits only when ui-guard.config.json opts in, and never over static findings (#2122)", async () => {
		const audit = async () => ({ block: "x" });
		expect(
			(await stop({ "src/a.svelte": BAD, "ui-guard.config.json": '{ "stopAudit": true }' }, audit))
				.audited
		).toBe(0);
		const off = await stop({ "src/a.svelte": GOOD }, audit);
		expect([off.audited, off.out]).toEqual([0, {}]);
	});
});
