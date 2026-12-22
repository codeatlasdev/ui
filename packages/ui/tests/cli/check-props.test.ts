import { describe, expect, it } from "bun:test";
import { buildCatalog } from "../../src/cli/check/catalog.ts";
import { checkSource } from "../../src/cli/check/source.ts";

// #2292: the dashboard recipe passed `label` to a `KpiCard` whose prop is `title`. The card forwards the rest to
// `<svelte:element>`, which took any name, and nobody said that `title` was missing: four numbers with no name.
const prop = (name: string, optional = true) => ({ name, optional });
const component = (
	name: string,
	props: object[],
	snippets: object[],
	rest?: string[],
	parent?: string
) => ({ name, import: "@codeatlasdev/ui", props, snippets, rest, extends: parent }) as never;
const catalog = buildCatalog({
	manifest: {
		components: [
			component(
				"KpiCard",
				[prop("title", false), prop("value", false), prop("hint")],
				[prop("chart")],
				["svelte:element"],
				"Omit<ComponentProps<typeof Card>, 'gap' | 'title'>"
			),
			component(
				"Card",
				[prop("title"), prop("gap"), prop("padding")],
				[],
				["svelte:element"],
				"ComponentProps<typeof Surface>"
			),
			component("Surface", [prop("elevation")], [], ["svelte:element"]),
			component("Stack", [prop("gap"), prop("as")], [prop("children")], ["svelte:element"]),
			component("Menu", [prop("open")], [prop("trigger", false), prop("children", false)]),
		],
		exports: [],
	},
	parts: { components: [] },
	packageExports: ["."],
});
const found = (markup: string) =>
	checkSource(
		"a.svelte",
		`<script>import { KpiCard, Menu, Stack } from "@codeatlasdev/ui"; let { title, rest } = $props();</script>\n${markup}`,
		catalog,
		{ guard: false }
	).map((f) => `${f.rule} ${f.measured}`);

describe("missing-prop", () => {
	it("names every required prop the tag does not pass, and the wrong name it did", () => {
		expect(found('<KpiCard label="Revenue" value="1" />')).toEqual([
			"missing-prop `KpiCard` needs `title`",
			"unknown-prop `KpiCard` has no prop `label`",
		]);
		expect(found("<KpiCard />")).toEqual(["missing-prop `KpiCard` needs `title`, `value`"]);
	});

	it("accepts a shorthand, a binding, a spread, and snippets given either way", () => {
		for (const ok of [
			"<KpiCard {title} value={1} />",
			"<KpiCard bind:title value={1} />",
			"<KpiCard {...rest} />",
			"<Menu>{#snippet trigger()}Open{/snippet}<p>Item</p></Menu>",
			"<Menu {trigger} {children} />",
		])
			expect([ok, found(ok)]).toEqual([ok, []]);
	});

	it("reports content that is only space or a comment", () => {
		expect(found("<Menu>{#snippet trigger()}Open{/snippet}\n<!-- soon -->\n</Menu>")).toEqual([
			"missing-prop `Menu` needs `children`",
		]);
	});
});

describe("unknown-prop on a component that can be any element", () => {
	it("takes the props of the components it extends, less the ones it omits", () => {
		expect(found('<KpiCard title="A" value="1" padding="sm" elevation={2} />')).toEqual([]);
		expect(found('<KpiCard title="A" value="1" gap="md" />')).toEqual([
			"unknown-prop `KpiCard` has no prop `gap`",
		]);
	});

	it("takes the attributes of HTML and refuses a name no element has", () => {
		expect(found('<Stack direction="row" />')).toEqual([
			"unknown-prop `Stack` has no prop `direction`",
		]);
		for (const ok of [
			'<Stack id="a" />',
			'<Stack as="form" action="/x" />',
			'<Stack as="button" type="button" />',
			'<Stack as="svg" viewBox="0 0 1 1" />',
			'<Stack as={rest} viewBox="0 0 1 1" />',
		])
			expect([ok, found(ok)]).toEqual([ok, []]);
	});
});
