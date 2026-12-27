import { describe, expect, it } from "bun:test";
import { buildCatalog } from "../../src/cli/check/catalog.ts";
import { applyEdits } from "../../src/cli/check/fix.ts";
import { checkSource } from "../../src/cli/check/source.ts";
import { LATER_RULES } from "../../src/cli/later-rules.ts";
import { getRule } from "../../src/lib/rules/all.ts";

// #3077: an icon among a control's children fails `check`, and `--fix` moves it to the snippet.
const catalog = buildCatalog({
	manifest: {
		components: ["Button", "TabsTrigger"].map((name) => ({
			name,
			import: "@codeatlasdev/ui",
			props: [],
			snippets: ["children", "leading", "trailing", "icon"].map((s) => ({
				name: s,
				optional: true,
			})),
		})) as never,
		exports: [],
	},
	parts: { components: [] },
	packageExports: ["."],
});
const head = `<script>import { Button, TabsTrigger } from "@codeatlasdev/ui";
import { Plus } from "@lucide/svelte";</script>\n`;
const run = (markup: string) => {
	const findings = checkSource("a.svelte", head + markup, catalog, { guard: false }).filter(
		(f) => f.rule === "icon-child"
	);
	return { findings, fixed: applyEdits(head + markup, findings).slice(head.length) };
};

describe("icon-child --fix (#3077)", () => {
	it("is an error that fails a run now", () => {
		expect([getRule("icon-child")?.severity, LATER_RULES.has("icon-child")]).toEqual([
			"error",
			false,
		]);
	});

	it.each([
		[
			"<Button><Plus size={14} /> New</Button>",
			"<Button>{#snippet leading()}<Plus size={14} />{/snippet} New</Button>",
		],
		[
			"<Button>Next <svg></svg></Button>",
			"<Button>Next {#snippet trailing()}<svg></svg>{/snippet}</Button>",
		],
		[
			'<Button><span class="i"><Plus /></span> New</Button>',
			'<Button>{#snippet leading()}<span class="i"><Plus /></span>{/snippet} New</Button>',
		],
		[
			"<TabsTrigger value='a'><Plus /> A</TabsTrigger>",
			"<TabsTrigger value='a'>{#snippet icon()}<Plus />{/snippet} A</TabsTrigger>",
		],
	])("fixes %s", (from, to) => {
		const { findings, fixed } = run(from);
		expect(findings).toHaveLength(1);
		expect(fixed).toBe(to);
		expect(run(fixed).findings).toEqual([]);
	});

	it.each([
		"<Button>{#snippet leading()}<svg></svg>{/snippet}<Plus /> New</Button>",
		"<TabsTrigger value='a'>A <Plus /></TabsTrigger>",
	])("reports %s and leaves it to the person", (markup) => {
		const { findings, fixed } = run(markup);
		expect(findings).toHaveLength(1);
		expect(fixed).toBe(markup);
	});
});
