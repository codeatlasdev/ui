import { describe, expect, it } from "bun:test";
import { agentReport, jsonReport, textReport } from "../../src/cli/check/format.ts";
import { loadCatalog } from "../../src/cli/check/load-catalog.ts";
import { checkSource } from "../../src/cli/check/source.ts";
import { built, DIST } from "../_helpers/dist.ts";

// The rules of how a screen is written (#2837, #2838, #2818, #2543, #2505), against the built manifest.
const catalog = built("components.json") ? loadCatalog(DIST) : undefined;

const script = (body: string) => `<script lang="ts">\n${body}\n</script>\n`;
const UI = (names: string) => `import { ${names} } from "@codeatlasdev/ui";`;
const found = (src: string, rule: string) =>
	checkSource("a.svelte", src, catalog!, { off: ["i18n-literal"] }).filter((f) => f.rule === rule);
const count = (src: string, rule: string) => found(src, rule).length;

describe.skipIf(!catalog)("unnamed-control (#2837)", () => {
	const imports = script(UI("Select, Switch, TextField, Field"));

	it("reports each control with no name, with the prop to add", () => {
		const hits = found(
			`${imports}<Select options={[]}/>\n<Switch/>\n<TextField/>`,
			"unnamed-control"
		);
		expect(hits).toHaveLength(3);
		expect(hits[0].fix).toContain('label="..."');
	});

	it("is silent when a name, a spread, a bound id or a labelling parent is there", () => {
		const src = `${imports}<Select options={[]} label="A" hideLabel />
<Switch aria-label="B" />
<TextField id="c" />
<TextField {...rest} />
<Field label="D"><TextField /></Field>
<Switch>Notify me</Switch>`;
		expect(count(src, "unnamed-control")).toBe(0);
	});
});

describe.skipIf(!catalog)("icon-child (#2543)", () => {
	const imports = script(`${UI("Button")}\nimport { Plus } from "@lucide/svelte";`);

	it("reports an icon before or after the label and names the snippet", () => {
		const [a, b] = found(
			`${imports}<Button><Plus /> New</Button>\n<Button>Next <svg /></Button>`,
			"icon-child"
		);
		expect(a.fix).toContain("leading()");
		expect(b.fix).toContain("trailing()");
	});

	// #3077: every control with an icon slot.
	it.each(["TabsTrigger", "DropdownMenuItem", "DropdownMenuSubTrigger"])(
		"names the `icon` snippet for %s",
		(name) => {
			const src = `${script(UI(name))}\n<script module>import { Plus } from "@lucide/svelte";</script>\n<${name} value="a"><Plus /> New</${name}>`;
			expect(found(src, "icon-child")[0]?.fix).toContain("{#snippet icon()}");
		}
	);

	it("leaves an icon-only button and the snippet form", () => {
		const src = `${imports}<Button aria-label="x"><Plus /></Button>\n<Button>{#snippet leading()}<Plus />{/snippet}New</Button>`;
		expect(count(src, "icon-child")).toBe(0);
	});
});

describe.skipIf(!catalog)("unsafe-key (#2505)", () => {
	it("reports a display text as a key, with the replacement", () => {
		const hits = found("{#each rows as row (row.label)}<p />{/each}", "unsafe-key");
		expect(hits[0].fix).toContain("{#each rows as row (row.id)}");
	});

	it("passes a list written in the file, ids and the index, and a marked line", () => {
		const src = `${script('const TABS = [{ label: "a" }];')}
{#each TABS as t (t.label)}<p />{/each}
{#each rows as r (r.id)}<p />{/each}
{#each rows as r, i (i)}<p />{/each}
<!-- ca-ui-workaround(#1): the names are unique in this table -->
{#each rows as r (r.name)}<p />{/each}`;
		expect(count(src, "unsafe-key")).toBe(0);
	});
});

describe.skipIf(!catalog)("hand-format (#2838)", () => {
	it("yields 2 findings on a hand-written date and price, each with its import", () => {
		const hits = found(
			"<p>{new Date().toLocaleDateString('pt-BR')} R$ {(1234/100).toFixed(2)}</p>",
			"hand-format"
		);
		expect(hits.map((h) => h.fix.match(/import \{ (\w+) \}/)?.[1])).toEqual([
			"formatDate",
			"formatCurrency",
		]);
		expect(count(script("const a = `R$ ${x.toFixed(2)}`;"), "hand-format")).toBe(1);
		expect(count("<p>{x.toFixed(2)} €</p>", "hand-format")).toBe(1);
	});

	it("passes a percentage, a CSS value and reading the time zone", () => {
		const src = `${script("const w = `${x.toFixed(2)}px`;\nconst z = Intl.DateTimeFormat().resolvedOptions().timeZone;")}<p>{p.toFixed(0)}%</p>`;
		expect(count(src, "hand-format")).toBe(0);
	});
});

describe.skipIf(!catalog)("fetch-in-effect and mutate-in-effect (#2818)", () => {
	it("reports a load that writes its own loading flag", () => {
		const src = script(`let loading = $state(false);
let data = $state();
$effect(() => {
	if (loading) return;
	loading = true;
	fetch("/a").then((r) => (data = r));
});`);
		expect(count(src, "fetch-in-effect")).toBe(1);
	});

	it("reports an awaited load through a function of the file", () => {
		const src = script(`let rows = $state([]);
async function load() { if (rows.length) return; rows = await api.list(); }
$effect(() => { load(); });`);
		expect(count(src, "fetch-in-effect")).toBe(1);
	});

	it("passes a resource, and an effect that writes what it does not read", () => {
		const src = script(`let out = $state();
const r = createResource(() => fetch("/a"));
$effect(() => { fetch("/log").then((x) => (out = x)); });`);
		expect(count(src, "fetch-in-effect")).toBe(0);
	});

	it("reports mutate in the tracked part, not in untrack or a callback", () => {
		const effect = (body: string) =>
			count(
				script(`const go = () => m.mutate();\n$effect(() => { ${body} });`),
				"mutate-in-effect"
			);
		expect(effect("if (!m.isPending) m.mutate();")).toBe(1);
		expect(effect("go();")).toBe(1);
		expect(effect("untrack(() => m.mutate());")).toBe(0);
		expect(effect("return on('x', () => m.mutate());")).toBe(0);
	});
});

describe.skipIf(!catalog)("how to turn a rule off (#2534)", () => {
	const result = (src: string) => ({
		files: ["a.svelte"],
		findings: checkSource("a.svelte", src, catalog!),
		errors: [],
	});

	it("names the config line once when i18n-literal dominates, and in the JSON", () => {
		const r = result("<p>Hello there</p>\n".repeat(12));
		for (const text of [textReport(r), agentReport(r)])
			expect(text.split('{ "rules": { "i18n-literal": "off" } }')).toHaveLength(2);
		expect(JSON.parse(jsonReport(r)).hint).toContain("12 i18n-literal findings");
		expect(JSON.parse(jsonReport(r)).findings).toHaveLength(12);
	});

	it("says nothing for one literal", () => {
		expect(JSON.parse(jsonReport(result("<p>Hello there</p>"))).hint).toBeUndefined();
	});
});
